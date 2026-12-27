import type { DiscussionConfig } from "@/lib/config/discussion-config";
import {
  loadDiscussionModerationSnapshot,
  type DiscussionModerationSnapshot,
} from "@/lib/discussion/discussion-moderation-snapshot";
import {
  loadKnownDiscussionData,
  saveKnownDiscussionData,
} from "@/lib/discussion/discussion-known-data-cache";
import { createNostrService, type Event } from "@/lib/nostr/nostr-service";

const pendingReads = new Map<string, Promise<DiscussionModerationSnapshot>>();

export function readKnownBusStopEvents(discussionId: string): Event[] {
  const cached = loadKnownDiscussionData<null, Event>(discussionId);
  return cached?.events ?? [];
}

export function readBusStopModerationSnapshot(
  busStops: string[],
  config: Pick<DiscussionConfig, "busStopDiscussionId" | "relays" | "defaultTimeout">,
): Promise<DiscussionModerationSnapshot> {
  const key = `${config.busStopDiscussionId}:${[...busStops].sort().join("|")}`;
  const pending = pendingReads.get(key);
  if (pending) return pending;

  const service = createNostrService({
    relays: config.relays,
    defaultTimeout: config.defaultTimeout ?? 5000,
  });
  const read = loadDiscussionModerationSnapshot(
    service,
    {
      idleTimeoutMs: config.defaultTimeout ?? 5000,
      hardTimeoutMs: (config.defaultTimeout ?? 5000) * 3,
      dedupWindowMs: 250,
    },
    {
      discussionId: config.busStopDiscussionId,
      relayUrls: config.relays
        .filter((relay) => relay.read)
        .map((relay) => relay.url),
      primaryTags: busStops,
    },
  )
    .then((nextSnapshot) => {
      const events = [
        ...nextSnapshot.primaryEvents,
        ...nextSnapshot.approvalEvents,
      ];
      saveKnownDiscussionData(config.busStopDiscussionId, {
        metadata: null,
        eventIds: events.map((event) => event.id),
        attemptedRelayUrls: nextSnapshot.attemptedRelayUrls,
        successfulEventRelayUrls: nextSnapshot.successfulRelayUrls,
        successfulRelays: [],
        events,
      });
      return nextSnapshot;
    })
    .finally(() => pendingReads.delete(key));
  pendingReads.set(key, read);
  return read;
}
