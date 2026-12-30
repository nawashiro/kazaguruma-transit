/** @jest-environment node */
import type { RateLimitResult } from "../rate-limit";

jest.mock("server-only", () => ({}), { virtual: true });

jest.mock("@/lib/db/data-manager", () => ({
  dataManager: {
    init: jest.fn(),
    getRateLimitByKey: jest.fn(),
    incrementRateLimit: jest.fn(),
    resetRateLimit: jest.fn(),
    clearRateLimits: jest.fn(),
  },
}));

type MockDataManager = {
  init: jest.Mock;
  getRateLimitByKey: jest.Mock;
  incrementRateLimit: jest.Mock;
  resetRateLimit: jest.Mock;
  clearRateLimits: jest.Mock;
};

let checkRateLimit: (ip: string) => Promise<RateLimitResult>;
let db: MockDataManager;

async function flushMicrotasks(): Promise<void> {
  for (let index = 0; index < 5; index += 1) {
    await Promise.resolve();
  }
}

function storedKeys(): string[] {
  return db.getRateLimitByKey.mock.calls.map(([key]: [string]) => key);
}

beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2026-12-30T01:00:00Z"));
  jest.resetModules();
  const rateLimit = await import("../rate-limit");
  checkRateLimit = rateLimit.checkRateLimit;
  const dataManagerModule = await import("@/lib/db/data-manager");
  db = dataManagerModule.dataManager as unknown as MockDataManager;
  db.init.mockResolvedValue(undefined);
  db.getRateLimitByKey.mockResolvedValue(null);
  db.incrementRateLimit.mockResolvedValue(undefined);
  db.resetRateLimit.mockResolvedValue(undefined);
  db.clearRateLimits.mockResolvedValue(undefined);
});

afterEach(() => {
  jest.useRealTimers();
});

describe("checkRateLimit", () => {
  it("同じIPは同じ日のうちは同じ64桁の16進値で数え、生IPを含まない", async () => {
    await checkRateLimit("192.0.2.1");
    jest.setSystemTime(new Date("2026-12-30T14:59:59Z"));
    await checkRateLimit("192.0.2.1");

    const [first, second] = storedKeys();
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(second).toBe(first);
    expect(first).not.toContain("192.0.2.1");
    expect(db.incrementRateLimit).toHaveBeenCalledWith(first);
  });

  it("別のIPは別の値になる", async () => {
    await checkRateLimit("192.0.2.1");
    await checkRateLimit("198.51.100.7");

    const [first, second] = storedKeys();
    expect(first).not.toBe(second);
  });

  it("Asia/Tokyoの日付が変わると同じIPでも値が変わる", async () => {
    await checkRateLimit("192.0.2.1");
    jest.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    await checkRateLimit("192.0.2.1");

    const [first, second] = storedKeys();
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(second).toMatch(/^[0-9a-f]{64}$/);
    expect(second).not.toBe(first);
  });

  it("日付切替時の削除が終わるまで後続の要求のカウンター操作を待たせる", async () => {
    await checkRateLimit("192.0.2.1");
    db.getRateLimitByKey.mockClear();
    db.incrementRateLimit.mockClear();
    db.clearRateLimits.mockClear();

    let resolveClear: () => void = () => {};
    db.clearRateLimits.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveClear = resolve;
      }),
    );

    jest.setSystemTime(new Date("2026-12-31T01:00:00Z"));
    const first = checkRateLimit("192.0.2.1");
    await flushMicrotasks();
    expect(db.clearRateLimits).toHaveBeenCalledTimes(1);

    const second = checkRateLimit("192.0.2.1");
    await flushMicrotasks();
    expect(db.getRateLimitByKey).not.toHaveBeenCalled();
    expect(db.incrementRateLimit).not.toHaveBeenCalled();

    resolveClear();
    await Promise.all([first, second]);
    expect(db.getRateLimitByKey).toHaveBeenCalledTimes(2);
    expect(db.incrementRateLimit).toHaveBeenCalledTimes(2);
    expect(storedKeys()[0]).toBe(storedKeys()[1]);
  });
});
