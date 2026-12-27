/**
 * Nostrのコミュニティ情報（停留所のアドバイス、意見交換の一覧、意見交換のスレッド）
 * を読み取り専用で取得する。取得はサーバーのメモリで期限付きにキャッシュする。
 * このモジュールは購読と取得だけを使い、イベントを送信しない。
 */
import type {
  DiscussionManagementReadResult,
  DiscussionManagementSnapshot,
} from "@/lib/discussion/discussion-management-read-coordinator";
import type { DiscussionDetailReadResult } from "@/lib/discussion/discussion-detail-read-coordinator";
import type { DiscussionModerationSnapshot } from "@/lib/discussion/discussion-moderation-snapshot";
import type { Event } from "@/lib/nostr/nostr-service";
import type { PostWithStats } from "@/types/discussion";
import { extractDiscussionFromNaddr } from "@/lib/nostr/naddr-utils";
import { buildDiscussionNaddr } from "@/lib/nostr/naddr-utils";
import { resolveDiscussionReferences } from "@/lib/discussion/discussion-reference-resolver";
import { combinePostsWithStats } from "@/lib/nostr/nostr-utils";
import { createNostrCache } from "../nostr-cache";
import { buildDiscussionUrl } from "../web-url";

export const ADVICE_TTL_MS = 5 * 60 * 1000;
export const DISCUSSION_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 100;

export interface DiscussionReadConfig {
  busStopDiscussionId: string;
  discussionListNaddr: string;
  relays: Array<{ url: string; read: boolean; write: boolean }>;
}

export interface BusStopAdviceArgs {
  stops: string[];
}

export interface BusStopAdviceItem {
  stop: string;
  content: string;
  evaluationStats: PostWithStats["evaluationStats"];
  url: string;
}

export interface BusStopAdviceOutput {
  url: string;
  fetchedAt: string | null;
  relays: string[];
  complete: boolean;
  reason?: string;
  advice: BusStopAdviceItem[];
}

export interface DiscussionsOutput {
  url: string;
  fetchedAt: string | null;
  relays: string[];
  complete: boolean;
  reason?: string;
  discussions: Array<{
    id: string;
    title: string;
    description: string;
    createdAt: number;
    url: string;
  }>;
}

export interface DiscussionDetailArgs {
  naddr: string;
}

export interface DiscussionDetailOutput {
  url: string;
  fetchedAt: string | null;
  relays: string[];
  complete: boolean;
  reason?: string;
  title?: string;
  description?: string;
  discussion?: {
    id: string;
    title: string;
    description: string;
    authorPubkey: string;
    createdAt: number;
    url: string;
  };
  posts: Array<{
    id: string;
    content: string;
    authorPubkey: string;
    createdAt: number;
    busStopTag?: string;
    evaluationStats: PostWithStats["evaluationStats"];
  }>;
}

export interface DiscussionReadDependencies {
  enabled: boolean;
  appUrl: string;
  config: DiscussionReadConfig;
  readBusStopSnapshot: (stops: string[]) => Promise<DiscussionModerationSnapshot>;
  projectBusStop: (input: {
    primaryEvents: Event[];
    approvalEvents: Event[];
    evaluationEvents: Event[];
    busStops: string[];
    approvalState: DiscussionModerationSnapshot["approvalState"];
  }) => { topPostsByStop: Map<string, PostWithStats> };
  readEvaluations: (postIds: string[]) => Promise<Event[]>;
  readDiscussions: (config: DiscussionReadConfig) => Promise<DiscussionManagementReadResult>;
  readDiscussionsById: (input: {
    naddr: string;
    config: DiscussionReadConfig;
  }) => Promise<DiscussionDetailReadResult>;
  now?: () => number;
  waitCapMs: number;
}

export interface DiscussionTools {
  getBusStopAdvice: (args: BusStopAdviceArgs) => Promise<BusStopAdviceOutput>;
  listDiscussions: () => Promise<DiscussionsOutput>;
  getDiscussion: (args: DiscussionDetailArgs) => Promise<DiscussionDetailOutput>;
  /** 経路のPDFに載せる、停留所ごとの上位のアドバイス。機能が無効ならnull。 */
  getBusStopMemo: (
    stops: string[],
  ) => Promise<Map<string, PostWithStats> | null>;
}

const DISABLED_REASON = "意見交換機能が無効のため取得しません。";
const EMPTY_STOPS_MESSAGE = "停留所を1つ以上指定してください。";
const INVALID_NADDR_MESSAGE = "意見交換のnaddrが正しくありません。";
const DISCUSSION_NOT_FOUND_MESSAGE = "指定された意見交換が見つかりませんでした。";
const READ_FAILED_REASON = "取得に失敗しました。";

function iso(timestamp: number | null): string | null {
  return timestamp === null ? null : new Date(timestamp).toISOString();
}

function uniqueStrings(values: string[]): string[] {
  return Array.from(new Set(values));
}

export function createDiscussionTools(
  deps: DiscussionReadDependencies,
): DiscussionTools {
  interface AdviceValue {
    advice: BusStopAdviceItem[];
    memo: Map<string, PostWithStats>;
  }
  const adviceCache = createNostrCache<AdviceValue>({
    ttlMs: ADVICE_TTL_MS,
    maxEntries: CACHE_MAX_ENTRIES,
    waitCapMs: deps.waitCapMs,
    ...(deps.now === undefined ? {} : { now: deps.now }),
  });
  const listCache = createNostrCache<DiscussionsOutput["discussions"]>({
    ttlMs: DISCUSSION_TTL_MS,
    maxEntries: CACHE_MAX_ENTRIES,
    waitCapMs: deps.waitCapMs,
    ...(deps.now === undefined ? {} : { now: deps.now }),
  });
  const detailCache = createNostrCache<Omit<DiscussionDetailOutput, "url" | "fetchedAt" | "relays" | "complete" | "reason">>({
    ttlMs: DISCUSSION_TTL_MS,
    maxEntries: CACHE_MAX_ENTRIES,
    waitCapMs: deps.waitCapMs,
    ...(deps.now === undefined ? {} : { now: deps.now }),
  });

  function busStopDiscussionUrl(): string {
    const base = deps.appUrl.replace(/\/+$/u, "");
    const [kind, pubkey, ...rest] = deps.config.busStopDiscussionId.split(":");
    const dTag = rest.join(":");
    if (Number(kind) !== 34550 || pubkey === undefined || dTag.length === 0) {
      return `${base}/discussions`;
    }
    return `${base}/discussions/${buildDiscussionNaddr(pubkey, dTag, deps.config.relays.map((relay) => relay.url))}`;
  }

  async function fetchAdvice(stops: string[]) {
    try {
      const snapshot = await deps.readBusStopSnapshot(stops);
      const initial = deps.projectBusStop({
        primaryEvents: snapshot.primaryEvents,
        approvalEvents: snapshot.approvalEvents,
        evaluationEvents: [],
        busStops: stops,
        approvalState: snapshot.approvalState,
      });
      const approvedIds = Array.from(
        new Set([...initial.topPostsByStop.values()].map((post) => post.id)),
      );
      const evaluationEvents =
        approvedIds.length === 0 ? [] : await deps.readEvaluations(approvedIds);
      const projected = deps.projectBusStop({
        primaryEvents: snapshot.primaryEvents,
        approvalEvents: snapshot.approvalEvents,
        evaluationEvents,
        busStops: stops,
        approvalState: snapshot.approvalState,
      });
      const advice: BusStopAdviceItem[] = [];
      for (const [stop, post] of projected.topPostsByStop.entries()) {
        advice.push({
          stop,
          content: post.content,
          evaluationStats: post.evaluationStats,
          url: busStopDiscussionUrl(),
        });
      }
      return {
        value: { advice, memo: projected.topPostsByStop },
        relays: snapshot.successfulRelayUrls,
        complete: snapshot.completionReason === "eose",
        ...(snapshot.completionReason === "eose"
          ? {}
          : { reason: snapshot.completionReason }),
      };
    } catch (error) {
      return {
        value: { advice: [] as BusStopAdviceItem[], memo: new Map<string, PostWithStats>() },
        relays: [] as string[],
        complete: false,
        reason: error instanceof Error ? error.message : READ_FAILED_REASON,
      };
    }
  }

  async function fetchDiscussions() {
    try {
      const result = await deps.readDiscussions(deps.config);
      const snapshot = result.snapshot;
      const discussions: DiscussionsOutput["discussions"] =
        snapshot === null ? [] : visibleDiscussions(snapshot);
      return {
        value: discussions,
        relays: uniqueStrings(
          Object.values(result.relayProvenance.successfulRelayUrlsByPhase).flatMap(
            (urls) => urls ?? [],
          ),
        ),
        complete: result.state === "ready",
        ...(result.state === "ready"
          ? {}
          : { reason: result.completionReason ?? result.error ?? READ_FAILED_REASON }),
      };
    } catch (error) {
      return {
        value: [] as DiscussionsOutput["discussions"],
        relays: [] as string[],
        complete: false,
        reason: error instanceof Error ? error.message : READ_FAILED_REASON,
      };
    }
  }

  async function fetchDetail(naddr: string) {
    try {
      const result = await deps.readDiscussionsById({
        naddr,
        config: deps.config,
      });
      const snapshot = result.snapshot;
      if (snapshot === null || snapshot.discussion === null) {
        return {
          value: {} as Omit<DiscussionDetailOutput, "url" | "fetchedAt" | "relays" | "complete" | "reason">,
          relays: [] as string[],
          complete: false,
          reason: result.error ?? DISCUSSION_NOT_FOUND_MESSAGE,
        };
      }
      const approvedPosts = snapshot.posts.filter(
        (post) => post.approved && post.approvalState !== "unknown",
      );
      const postsWithStats = combinePostsWithStats(
        approvedPosts,
        snapshot.evaluations,
      );
      return {
        value: {
          title: snapshot.discussion.title,
          description: snapshot.discussion.description,
          discussion: {
            id: snapshot.discussion.id,
            title: snapshot.discussion.title,
            description: snapshot.discussion.description,
            authorPubkey: snapshot.discussion.authorPubkey,
            createdAt: snapshot.discussion.createdAt,
            url: buildDiscussionUrl(deps.appUrl, snapshot.discussion),
          },
          posts: postsWithStats.map((post) => ({
            id: post.id,
            content: post.content,
            authorPubkey: post.authorPubkey,
            createdAt: post.createdAt,
            ...(post.busStopTag === undefined ? {} : { busStopTag: post.busStopTag }),
            evaluationStats: post.evaluationStats,
          })),
        },
        relays: uniqueStrings(
          Object.values(result.relayProvenance.successfulRelayUrlsByPhase).flatMap(
            (urls) => urls ?? [],
          ),
        ),
        complete: result.state === "ready",
        ...(result.state === "ready"
          ? {}
          : { reason: result.completionReason ?? result.error ?? READ_FAILED_REASON }),
      };
    } catch (error) {
      return {
        value: {} as Omit<DiscussionDetailOutput, "url" | "fetchedAt" | "relays" | "complete" | "reason">,
        relays: [] as string[],
        complete: false,
        reason: error instanceof Error ? error.message : READ_FAILED_REASON,
      };
    }
  }

  function visibleDiscussions(
    snapshot: DiscussionManagementSnapshot,
  ): DiscussionsOutput["discussions"] {
    const posts = snapshot.listingPosts;
    const referenced = snapshot.referencedDiscussions;
    const approvedReferenceIds = new Set(
      posts
        .filter(
          (post) => post.approved && post.approvalState === "approved",
        )
        .flatMap((post) =>
          resolveDiscussionReferences(post.event?.tags ?? []).references.map(
            (reference) => reference.discussionId,
          ),
        ),
    );
    return referenced
      .filter((discussion) => approvedReferenceIds.has(discussion.id))
      .sort((left, right) => right.createdAt - left.createdAt)
      .map((discussion) => ({
        id: discussion.id,
        title: discussion.title,
        description: discussion.description,
        createdAt: discussion.createdAt,
        url: buildDiscussionUrl(deps.appUrl, discussion),
      }));
  }

  return {
    async getBusStopAdvice(args) {
      const stops = args.stops.map((stop) => stop.trim()).filter((stop) => stop.length > 0);
      if (stops.length === 0) {
        throw new Error(EMPTY_STOPS_MESSAGE);
      }
      const url = `${deps.appUrl.replace(/\/+$/u, "")}/discussions`;
      if (!deps.enabled) {
        return {
          url,
          fetchedAt: null,
          relays: [],
          complete: false,
          reason: DISABLED_REASON,
          advice: [],
        };
      }
      const key = [...stops].sort().join("|");
      const cached = await adviceCache.get(key, () => fetchAdvice(stops));
      return {
        url,
        fetchedAt: iso(cached.fetchedAt),
        relays: cached.relays,
        complete: cached.complete,
        ...(cached.reason === undefined ? {} : { reason: cached.reason }),
        advice: cached.value?.advice ?? [],
      };
    },
    async getBusStopMemo(stops) {
      if (!deps.enabled) return null;
      const normalized = stops
        .map((stop) => stop.trim())
        .filter((stop) => stop.length > 0);
      if (normalized.length === 0) return null;
      const key = [...normalized].sort().join("|");
      const cached = await adviceCache.get(key, () => fetchAdvice(normalized));
      return cached.value?.memo ?? null;
    },
    async listDiscussions() {
      const url = `${deps.appUrl.replace(/\/+$/u, "")}/discussions`;
      if (!deps.enabled) {
        return {
          url,
          fetchedAt: null,
          relays: [],
          complete: false,
          reason: DISABLED_REASON,
          discussions: [],
        };
      }
      const cached = await listCache.get("list", () => fetchDiscussions());
      return {
        url,
        fetchedAt: iso(cached.fetchedAt),
        relays: cached.relays,
        complete: cached.complete,
        ...(cached.reason === undefined ? {} : { reason: cached.reason }),
        discussions: cached.value ?? [],
      };
    },
    async getDiscussion(args) {
      const naddr = args.naddr.trim();
      const info = extractDiscussionFromNaddr(naddr);
      if (info === null) {
        throw new Error(INVALID_NADDR_MESSAGE);
      }
      const url = buildDiscussionUrl(deps.appUrl, {
        dTag: info.dTag,
        authorPubkey: info.authorPubkey,
        relays: info.relays,
      });
      if (!deps.enabled) {
        return {
          url,
          fetchedAt: null,
          relays: [],
          complete: false,
          reason: DISABLED_REASON,
          posts: [],
        };
      }
      const cached = await detailCache.get(naddr, () => fetchDetail(naddr));
      const detail = cached.value;
      return {
        url,
        fetchedAt: iso(cached.fetchedAt),
        relays: cached.relays,
        complete: cached.complete,
        ...(cached.reason === undefined ? {} : { reason: cached.reason }),
        ...(detail === undefined ? {} : detail),
        posts: detail?.posts ?? [],
      };
    },
  };
}
