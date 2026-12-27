import { createNostrCache, type FetchedValue } from "../nostr-cache";

interface FakeClock {
  now: () => number;
  advance: (ms: number) => void;
}

function createClock(start = 1_000): FakeClock {
  let current = start;
  return {
    now: () => current,
    advance: (ms) => {
      current += ms;
    },
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const flushed = () => new Promise((resolve) => setTimeout(resolve, 0));

function ok<T>(value: T, extra: Partial<FetchedValue<T>> = {}): FetchedValue<T> {
  return { value, relays: ["wss://relay.example"], complete: true, ...extra };
}

describe("Nostrのメモリキャッシュ", () => {
  it("期限内は再取得せず、同じ内容と取得時刻を返す", async () => {
    const clock = createClock();
    const cache = createNostrCache<string>({
      ttlMs: 1000,
      maxEntries: 10,
      waitCapMs: 100,
      now: clock.now,
    });
    const fetcher = jest.fn().mockResolvedValue(ok("value-1"));

    const first = await cache.get("k", fetcher);
    clock.advance(999);
    const second = await cache.get("k", fetcher);

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(first).toEqual(
      expect.objectContaining({
        value: "value-1",
        complete: true,
        relays: ["wss://relay.example"],
        fromCache: false,
        stale: false,
      }),
    );
    expect(second).toEqual(
      expect.objectContaining({
        value: "value-1",
        fetchedAt: first.fetchedAt,
        fromCache: true,
        stale: false,
      }),
    );
  });

  it("期限切れは古い値を返しつつ裏で1回だけ更新する", async () => {
    const clock = createClock();
    const cache = createNostrCache<string>({
      ttlMs: 100,
      maxEntries: 10,
      waitCapMs: 5,
      now: clock.now,
    });
    const first = jest.fn().mockResolvedValue(ok("old"));
    await cache.get("k", first);

    const refresh = deferred<FetchedValue<string>>();
    const refreshFetcher = jest.fn(() => refresh.promise);
    clock.advance(101);
    const stale = await cache.get("k", refreshFetcher);

    expect(stale).toEqual(
      expect.objectContaining({
        value: "old",
        stale: true,
        reason: "stale",
      }),
    );
    expect(refreshFetcher).toHaveBeenCalledTimes(1);

    const concurrent = await cache.get("k", refreshFetcher);
    expect(concurrent.value).toBe("old");
    expect(refreshFetcher).toHaveBeenCalledTimes(1);

    refresh.resolve(ok("new"));
    await flushed();

    const fresh = await cache.get("k", jest.fn());
    expect(fresh).toEqual(
      expect.objectContaining({ value: "new", stale: false }),
    );
    expect(fresh.fetchedAt).toBeGreaterThan(stale.fetchedAt ?? 0);
  });

  it("同じキーの同時要求は1回の取得にまとめる", async () => {
    const clock = createClock();
    const cache = createNostrCache<string>({
      ttlMs: 1000,
      maxEntries: 10,
      waitCapMs: 100,
      now: clock.now,
    });
    const pending = deferred<FetchedValue<string>>();
    const fetcher = jest.fn(() => pending.promise);

    const first = cache.get("k", fetcher);
    const second = cache.get("k", fetcher);
    pending.resolve(ok("shared"));

    expect((await first).value).toBe("shared");
    expect((await second).value).toBe("shared");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("待ち上限を超えたらキャッシュがなければ理由を返す", async () => {
    const clock = createClock();
    const cache = createNostrCache<string>({
      ttlMs: 1000,
      maxEntries: 10,
      waitCapMs: 10,
      now: clock.now,
    });
    const never = new Promise<FetchedValue<string>>(() => undefined);

    const result = await cache.get("k", () => never);

    expect(result.value).toBeUndefined();
    expect(result.complete).toBe(false);
    expect(result.reason).toBe("hard-timeout");
    expect(result.relays).toEqual([]);
    expect(result.fetchedAt).toBeNull();
  });

  it("取得の失敗は理由を返し、次の機会に取り直す", async () => {
    const clock = createClock();
    const cache = createNostrCache<string>({
      ttlMs: 1000,
      maxEntries: 10,
      waitCapMs: 100,
      now: clock.now,
    });
    const failing = jest.fn().mockRejectedValue(new Error("relay down"));

    const failed = await cache.get("k", failing);
    expect(failed.value).toBeUndefined();
    expect(failed.complete).toBe(false);
    expect(failed.reason).toBe("relay down");

    const succeeded = await cache.get("k", jest.fn().mockResolvedValue(ok("ok")));
    expect(succeeded.value).toBe("ok");
  });

  it("取得状況として取得元リレーと部分取得の理由を保持する", async () => {
    const clock = createClock();
    const cache = createNostrCache<string>({
      ttlMs: 1000,
      maxEntries: 10,
      waitCapMs: 100,
      now: clock.now,
    });

    const result = await cache.get(
      "k",
      jest.fn().mockResolvedValue(
        ok("partial", {
          relays: ["wss://a.example", "wss://b.example"],
          complete: false,
          reason: "idle-timeout",
        }),
      ),
    );

    expect(result).toEqual(
      expect.objectContaining({
        value: "partial",
        relays: ["wss://a.example", "wss://b.example"],
        complete: false,
        reason: "idle-timeout",
      }),
    );
  });

  it("上限件数を超えたら古い順に捨てる", async () => {
    const clock = createClock();
    const cache = createNostrCache<string>({
      ttlMs: 10_000,
      maxEntries: 2,
      waitCapMs: 100,
      now: clock.now,
    });
    await cache.get("a", jest.fn().mockResolvedValue(ok("A")));
    clock.advance(10);
    await cache.get("b", jest.fn().mockResolvedValue(ok("B")));
    clock.advance(10);
    await cache.get("c", jest.fn().mockResolvedValue(ok("C")));

    const dropped = jest.fn().mockResolvedValue(ok("A2"));
    await cache.get("a", dropped);
    expect(dropped).toHaveBeenCalledTimes(1);
    const kept = jest.fn();
    expect((await cache.get("c", kept)).value).toBe("C");
    expect(kept).not.toHaveBeenCalled();
  });

  it("retry=falseを指定した組み立てでは失敗した取得をキャッシュしない", async () => {
    const clock = createClock();
    const cache = createNostrCache<string>({
      ttlMs: 1000,
      maxEntries: 10,
      waitCapMs: 50,
      now: clock.now,
    });
    const failing = jest.fn().mockRejectedValue(new Error("boom"));
    await cache.get("k", failing);
    const retried = jest.fn().mockResolvedValue(ok("recovered"));

    expect((await cache.get("k", retried)).value).toBe("recovered");
    expect(failing).toHaveBeenCalledTimes(1);
  });
});
