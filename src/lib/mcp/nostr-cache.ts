/**
 * Nostrの読み取りを、プロセスのメモリで期限付きにキャッシュする。
 * 期限内はリレーへ問い合わせない。期限切れは古い値を返しつつ裏で更新する。
 * 単一プロセスのメモリだけに置き、永続化しない。
 */

export interface FetchedValue<T> {
  value: T;
  relays: string[];
  complete: boolean;
  reason?: string;
}

export interface CacheResult<T> {
  value: T | undefined;
  relays: string[];
  complete: boolean;
  reason?: string;
  /** 取得時刻（ミリ秒）。取得結果がないときはnull。 */
  fetchedAt: number | null;
  fromCache: boolean;
  stale: boolean;
}

export interface NostrCacheOptions {
  ttlMs: number;
  maxEntries: number;
  /** キャッシュがないとき、取得の完了を待つ上限（ミリ秒）。 */
  waitCapMs: number;
  now?: () => number;
}

interface CacheEntry<T> {
  value: T;
  relays: string[];
  complete: boolean;
  reason?: string;
  fetchedAt: number;
}

export interface NostrCache<T> {
  get: (
    key: string,
    fetcher: () => Promise<FetchedValue<T>>,
  ) => Promise<CacheResult<T>>;
  clear: () => void;
  size: () => number;
}

export const CACHE_REASON_STALE = "stale";
export const CACHE_REASON_TIMEOUT = "hard-timeout";

type FetchOutcome<T> =
  | { status: "ok"; fetched: FetchedValue<T>; entry: CacheEntry<T> }
  | { status: "error"; message: string };

function waitAtMost<R>(
  promise: Promise<R>,
  milliseconds: number,
): Promise<{ status: "resolved"; value: R } | { status: "timeout" }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise.then((value) => ({ status: "resolved" as const, value })),
    new Promise<{ status: "timeout" }>((resolve) => {
      timer = setTimeout(() => resolve({ status: "timeout" }), milliseconds);
    }),
  ]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}

export function createNostrCache<T>(options: NostrCacheOptions): NostrCache<T> {
  const now = options.now ?? Date.now;
  const entries = new Map<string, CacheEntry<T>>();
  const inFlight = new Map<string, Promise<FetchOutcome<T>>>();

  function remember(key: string, fetched: FetchedValue<T>): CacheEntry<T> {
    const entry: CacheEntry<T> = {
      value: fetched.value,
      relays: fetched.relays,
      complete: fetched.complete,
      ...(fetched.reason === undefined ? {} : { reason: fetched.reason }),
      fetchedAt: now(),
    };
    entries.delete(key);
    entries.set(key, entry);
    while (entries.size > options.maxEntries) {
      const oldest = entries.keys().next();
      if (oldest.done === true) break;
      entries.delete(oldest.value);
    }
    return entry;
  }

  function startFetch(
    key: string,
    fetcher: () => Promise<FetchedValue<T>>,
  ): Promise<FetchOutcome<T>> {
    const existing = inFlight.get(key);
    if (existing !== undefined) return existing;
    const started = Promise.resolve()
      .then(fetcher)
      .then<FetchOutcome<T>>((fetched) => {
        const entry = remember(key, fetched);
        return { status: "ok", fetched, entry };
      })
      .catch<FetchOutcome<T>>((error: unknown) => ({
        status: "error",
        message: error instanceof Error ? error.message : String(error),
      }))
      .finally(() => {
        inFlight.delete(key);
      });
    inFlight.set(key, started);
    return started;
  }

  function fromEntry(
    entry: CacheEntry<T>,
    stale: boolean,
    reason?: string,
  ): CacheResult<T> {
    const finalReason =
      reason ?? (entry.complete ? undefined : entry.reason);
    return {
      value: entry.value,
      relays: entry.relays,
      complete: entry.complete,
      ...(finalReason === undefined ? {} : { reason: finalReason }),
      fetchedAt: entry.fetchedAt,
      fromCache: true,
      stale,
    };
  }

  function empty(cacheResultReason: string): CacheResult<T> {
    return {
      value: undefined,
      relays: [],
      complete: false,
      reason: cacheResultReason,
      fetchedAt: null,
      fromCache: false,
      stale: false,
    };
  }

  return {
    async get(key, fetcher) {
      const entry = entries.get(key);
      if (entry !== undefined && now() - entry.fetchedAt < options.ttlMs) {
        return fromEntry(entry, false);
      }

      const pending = startFetch(key, fetcher);
      if (entry !== undefined) {
        // 期限切れの値は古いまま返し、更新は裏で続ける。
        return fromEntry(entry, true, CACHE_REASON_STALE);
      }

      const outcome = await waitAtMost(pending, options.waitCapMs);
      if (outcome.status === "timeout") {
        return empty(CACHE_REASON_TIMEOUT);
      }
      const result = outcome.value;
      if (result.status === "error") {
        return empty(result.message);
      }
      const fetched = result.fetched;
      return {
        value: fetched.value,
        relays: fetched.relays,
        complete: fetched.complete,
        ...(fetched.reason === undefined ? {} : { reason: fetched.reason }),
        fetchedAt: result.entry.fetchedAt,
        fromCache: false,
        stale: false,
      };
    },
    clear() {
      entries.clear();
      inFlight.clear();
    },
    size() {
      return entries.size;
    },
  };
}
