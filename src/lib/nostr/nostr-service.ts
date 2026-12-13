import NDK, {
  NDKEvent,
  NDKPrivateKeySigner,
  NDKRelaySet,
  type NDKFilter,
  type NostrEvent,
} from "@nostr-dev-kit/ndk";
import { logger } from "@/utils/logger";
import { normalizeDiscussionId } from "@/lib/nostr/naddr-utils";
import { isModeratorRequestEvent } from "@/lib/discussion/moderator-request";
import {
  dedupeAndSortEvents as dedupeAndSortEventsShared,
} from "@/lib/nostr/event-deduplication";

export type Event = NostrEvent & { id: string; sig: string; kind: number };
export type Filter = NDKFilter<number>;
export type CompletionReason =
  | "eose"
  | "idle-timeout"
  | "hard-timeout"
  | "cancelled";

export interface EventFetchCompletion {
  events: Event[];
  completionReason: CompletionReason;
  eventCount: number;
  elapsedMs: number;
  startedAt: number;
  lastEventAt: number;
  eoseReceived: boolean;
  relayUrls: string[];
  duplicateCount: number;
  /** Relay URLs that delivered each event, including duplicate deliveries. */
  sourceRelayUrlsByEventId: Record<string, string[]>;
}

const getSourceRelayUrl = (event: NDKEvent): string | null => {
  const relay = (event as NDKEvent & { relay?: { url?: unknown } }).relay;
  return typeof relay?.url === "string" ? relay.url : null;
};

export interface ReadEventsOptions {
  idleTimeoutMs?: number;
  hardTimeoutMs?: number;
  relayUrls?: string[];
}

export const dedupeAndSortEvents = (events: Event[]): Event[] =>
  dedupeAndSortEventsShared(events);

const mergeEvent = (current: Event[], incoming: Event): Event[] => {
  const updated = dedupeAndSortEventsShared([...current, incoming]);
  if (
    updated.length === current.length &&
    updated.every((event, index) => event === current[index])
  ) {
    return current;
  }

  return updated;
};

const normalizeDiscussionIdForRead = (discussionId: string): string | null => {
  try {
    return normalizeDiscussionId(discussionId);
  } catch (error) {
    logger.error("Invalid discussion id:", error);
    return null;
  }
};

export interface NostrRelayConfig {
  url: string;
  read: boolean;
  write: boolean;
}

export interface NostrServiceConfig {
  relays: NostrRelayConfig[];
  defaultTimeout: number;
}

export class NostrService {
  private ndk: NDK;
  private relays: string[];
  private writeRelays: string[];
  private config: NostrServiceConfig;
  private connectPromise?: Promise<void>;
  private readonly pendingReads = new Map<string, Promise<EventFetchCompletion>>();

  constructor(config: NostrServiceConfig) {
    this.config = config;
    this.relays = config.relays
      .filter((relay) => relay.read)
      .map((relay) => relay.url);
    this.writeRelays = config.relays
      .filter((relay) => relay.write)
      .map((relay) => relay.url);
    this.ndk = new NDK({
      explicitRelayUrls: Array.from(
        new Set([...this.relays, ...this.writeRelays])
      ),
      autoConnectUserRelays: false,
    });
  }

  private toRawEvent(event: NDKEvent): Event {
    const raw = event.rawEvent();
    return {
      ...raw,
      kind: Number(raw.kind),
    };
  }

  private async ensureConnected(): Promise<void> {
    if (!this.connectPromise) {
      this.connectPromise = this.ndk.connect(this.config.defaultTimeout).catch(
        (error) => {
          this.connectPromise = undefined;
          throw error;
        }
      );
    }
    await this.connectPromise;
  }

  private collectEventsWithCompletion(
    filters: Filter[],
    options: ReadEventsOptions = {}
  ): Promise<EventFetchCompletion> {
    if (filters.length === 0) {
      const now = Date.now();
      return Promise.resolve({
        events: [],
        completionReason: "eose",
        eventCount: 0,
        elapsedMs: 0,
        startedAt: now,
        lastEventAt: now,
        eoseReceived: true,
        relayUrls: [],
        duplicateCount: 0,
        sourceRelayUrlsByEventId: {},
      });
    }

    const idleTimeoutMs = options.idleTimeoutMs ?? this.config.defaultTimeout;
    const hardTimeoutMs = Math.max(
      options.hardTimeoutMs ?? this.config.defaultTimeout * 3,
      idleTimeoutMs + 1
    );
    const relayUrls = Array.from(new Set(options.relayUrls ?? this.relays));
    const relaySet = relayUrls.length > 0
      && options.relayUrls
      ? NDKRelaySet.fromRelayUrls(relayUrls, this.ndk)
      : undefined;

    return new Promise((resolve) => {
      const startedAt = Date.now();
      let lastEventAt = startedAt;
      let closed = false;
      let eoseReceived = false;
      let duplicateCount = 0;
      const collected: Event[] = [];
      const sourceRelayUrlsByEventId = new Map<string, Set<string>>();
      const subscriptionRef: { current?: { stop: () => void } } = {};
      const timerRefs: {
        idle?: ReturnType<typeof setTimeout>;
        hard?: ReturnType<typeof setTimeout>;
      } = {};

      const closeSubscription = () => {
        subscriptionRef.current?.stop();
      };

      const finalize = (completionReason: CompletionReason) => {
        if (closed) return;
        closed = true;
        if (timerRefs.idle) clearTimeout(timerRefs.idle);
        if (timerRefs.hard) clearTimeout(timerRefs.hard);
        closeSubscription();

        const events = dedupeAndSortEvents(collected);
        const sourceRelays = Object.fromEntries(
          Array.from(sourceRelayUrlsByEventId, ([eventId, urls]) => [
            eventId,
            Array.from(urls).sort(),
          ])
        );
        logger.info("nostr read completed", {
          eventCount: events.length,
          duplicateCount,
          completionReason,
          elapsedMs: Date.now() - startedAt,
          relayCount: relayUrls.length,
        });
        resolve({
          events,
          completionReason,
          eventCount: events.length,
          elapsedMs: Date.now() - startedAt,
          startedAt,
          lastEventAt,
          eoseReceived,
          relayUrls,
          duplicateCount,
          sourceRelayUrlsByEventId: sourceRelays,
        });
      };

      const resetIdleTimer = () => {
        if (timerRefs.idle) clearTimeout(timerRefs.idle);
        timerRefs.idle = setTimeout(() => finalize("idle-timeout"), idleTimeoutMs);
      };

      timerRefs.hard = setTimeout(() => finalize("hard-timeout"), hardTimeoutMs);
      resetIdleTimer();

      const startSubscription = () => {
        if (closed) return;

        const subscription = this.ndk.subscribe(
          filters,
          {
            closeOnEose: true,
            ...(relaySet ? { relaySet } : {}),
            onEvent: (event) => {
              if (closed) return;

              lastEventAt = Date.now();
              resetIdleTimer();

              const rawEvent = this.toRawEvent(event);
              const sourceRelayUrl = getSourceRelayUrl(event);
              if (sourceRelayUrl) {
                const sources = sourceRelayUrlsByEventId.get(rawEvent.id) ?? new Set<string>();
                sources.add(sourceRelayUrl);
                sourceRelayUrlsByEventId.set(rawEvent.id, sources);
              }
              const updated = mergeEvent(collected, rawEvent);
              if (updated === collected) {
                duplicateCount += 1;
                return;
              }

              collected.length = 0;
              collected.push(...updated);
            },
            onEose: () => {
              if (closed) return;
              eoseReceived = true;
              finalize("eose");
            },
          }
        );
        subscriptionRef.current = subscription;
        if (closed) subscription.stop();
      };

      this.ensureConnected()
        .then(startSubscription)
        .catch((error) => {
          logger.error("Failed to connect before reading events:", error);
          finalize("hard-timeout");
        });
    });
  }

  async getEventsWithCompletion(
    filters: Filter[],
    options: ReadEventsOptions = {}
  ): Promise<EventFetchCompletion> {
    const readKey = JSON.stringify({ filters, options });
    const existingRead = this.pendingReads.get(readKey);
    if (existingRead) return existingRead;

    const readPromise = this.readEventsWithCompletion(filters, options);
    this.pendingReads.set(readKey, readPromise);
    try {
      return await readPromise;
    } finally {
      this.pendingReads.delete(readKey);
    }
  }

  private async readEventsWithCompletion(
    filters: Filter[],
    options: ReadEventsOptions = {}
  ): Promise<EventFetchCompletion> {
    try {
      return await this.collectEventsWithCompletion(filters, options);
    } catch (error) {
      logger.error("Failed to get events with completion:", error);
      const now = Date.now();
      return {
        events: [],
        completionReason: "hard-timeout",
        eventCount: 0,
        elapsedMs: 0,
        startedAt: now,
        lastEventAt: now,
        eoseReceived: false,
        relayUrls: options.relayUrls ?? this.relays,
        duplicateCount: 0,
        sourceRelayUrlsByEventId: {},
      };
    }
  }

  async getEventsOnEose(filters: Filter[]): Promise<Event[]> {
    try {
      const { events } = await this.getEventsWithCompletion(filters);
      return events;
    } catch (error) {
      logger.error("Failed to get events:", error);
      return [];
    }
  }

  async getEvents(filters: Filter[]): Promise<Event[]> {
    const events = await this.getEventsOnEose(filters);
    return events.filter((event) => !isModeratorRequestEvent(event));
  }

  async publishEvent(
    event: Omit<Event, "id" | "sig" | "pubkey">,
    secretKey: Uint8Array
  ): Promise<boolean> {
    try {
      await this.ensureConnected();
      const signer = new NDKPrivateKeySigner(Buffer.from(secretKey).toString("hex"));
      const ndkEvent = new NDKEvent(this.ndk, {
        ...event,
        pubkey: signer.pubkey,
      });
      await ndkEvent.sign(signer);
      const publishedToRelays = await ndkEvent.publish(
        undefined,
        this.config.defaultTimeout
      );
      return publishedToRelays.size > 0;
    } catch (error) {
      logger.error("Failed to publish event:", error);
      return false;
    }
  }

  async publishSignedEvent(signedEvent: Event): Promise<boolean> {
    try {
      await this.ensureConnected();
      const ndkEvent = new NDKEvent(this.ndk, signedEvent);
      const publishedToRelays = await ndkEvent.publish(
        undefined,
        this.config.defaultTimeout
      );
      return publishedToRelays.size > 0;
    } catch (error) {
      logger.error("Failed to publish signed event:", error);
      return false;
    }
  }

  async getProfile(pubkeys: string[]): Promise<Event[]> {
    const events = await this.getEvents([
      {
        kinds: [0],
        authors: pubkeys,
      },
    ]);

    return events;
  }

  async getEvaluations(
    pubkey: string,
    discussionId?: string
  ): Promise<Event[]> {
    const filters: Filter = {
      kinds: [7],
      authors: [pubkey],
    };

    if (discussionId) {
      const normalizedDiscussionId = normalizeDiscussionIdForRead(discussionId);
      if (!normalizedDiscussionId) {
        return [];
      }
      filters["#a"] = [normalizedDiscussionId];
    }

    return this.getEvents([filters]);
  }

  async getEvaluationsForPosts(postIds: string[]): Promise<Event[]> {
    if (postIds.length === 0) {
      return [];
    }

    const filter: Filter = {
      kinds: [7],
      "#e": postIds,
    };

    return this.getEvents([filter]);
  }

  createPostEvent(
    content: string,
    discussionId: string,
    busStopTag?: string
  ): Omit<Event, "id" | "sig" | "pubkey"> {
    let discussionHexId = discussionId;
    try {
      discussionHexId = normalizeDiscussionId(discussionId);
    } catch (error) {
      logger.error("Failed to normalize discussion id:", error);
      throw new Error(
        `Invalid discussion id: ${
          error instanceof Error ? error.message : "Unknown error"
        }`
      );
    }

    const tags: string[][] = [["a", discussionHexId]];

    if (busStopTag) {
      tags.push(["t", busStopTag]);
    }

    return {
      kind: 1111,
      created_at: Math.floor(Date.now() / 1000),
      tags,
      content,
    };
  }

  createApprovalEvent(
    postEvent: Event,
    discussionId: string
  ): Omit<Event, "id" | "sig" | "pubkey"> {
    let discussionHexId = discussionId;
    try {
      discussionHexId = normalizeDiscussionId(discussionId);
    } catch (error) {
      logger.error("Failed to normalize discussion id:", error);
      throw new Error(
        `Invalid discussion id: ${
          error instanceof Error ? error.message : "Unknown error"
        }`
      );
    }

    const tags: string[][] = [
      ["a", discussionHexId],
      ["e", postEvent.id],
      ["p", postEvent.pubkey],
      ["k", postEvent.kind.toString()],
    ];

    return {
      kind: 4550,
      created_at: Math.floor(Date.now() / 1000),
      tags,
      content: JSON.stringify(postEvent),
    };
  }

  createEvaluationEvent(
    targetEventId: string,
    rating: "+" | "-",
    discussionId?: string
  ): Omit<Event, "id" | "sig" | "pubkey"> {
    const tags: string[][] = [["e", targetEventId]];

    if (discussionId) {
      try {
        const discussionHexId = normalizeDiscussionId(discussionId);
        tags.push(["a", discussionHexId]);
      } catch (error) {
        logger.error("Failed to normalize discussion id:", error);
        throw new Error(
          `Invalid discussion id: ${
            error instanceof Error ? error.message : "Unknown error"
          }`
        );
      }
    }

    return {
      kind: 7,
      created_at: Math.floor(Date.now() / 1000),
      tags,
      content: rating,
    };
  }

  createRevocationEvent(
    approvalEventId: string,
    discussionId?: string
  ): Omit<Event, "id" | "sig" | "pubkey"> {
    const tags: string[][] = [["e", approvalEventId]];

    if (discussionId) {
      tags.push(["h", discussionId]);
    }

    return {
      kind: 5,
      created_at: Math.floor(Date.now() / 1000),
      tags,
      content: "Revoked approval",
    };
  }

  disconnect(): void {
    this.ndk.pool.relays.forEach((relay) => relay.disconnect());
    this.connectPromise = undefined;
  }
}

const serviceSingletons = new Map<string, NostrService>();

export const getNostrServiceConfigKey = (config: NostrServiceConfig): string => {
  const normalizedRelays = config.relays.map((relay) => ({
    url: relay.url,
    read: relay.read,
    write: relay.write,
  }));
  return JSON.stringify({
    relays: normalizedRelays,
    defaultTimeout: config.defaultTimeout,
  });
};

export const createNostrService = (
  config: NostrServiceConfig
): NostrService => {
  const cacheKey = getNostrServiceConfigKey(config);
  const existing = serviceSingletons.get(cacheKey);
  if (existing) {
    return existing;
  }

  const service = new NostrService(config);
  serviceSingletons.set(cacheKey, service);
  return service;
};
