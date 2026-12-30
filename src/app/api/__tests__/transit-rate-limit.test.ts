import { NextRequest } from "next/server";
import { GET, POST } from "../transit/route";
import { dataManager } from "@/lib/db/data-manager";
import { searchRoutes } from "@/lib/transit/search-routes";

jest.mock("server-only", () => ({}), { virtual: true });
jest.unmock("@/lib/api/rate-limit-middleware");
jest.mock("@/lib/db/data-manager", () => ({ dataManager: {
  init: jest.fn(), getRateLimitByKey: jest.fn(), resetRateLimit: jest.fn(), incrementRateLimit: jest.fn(), clearRateLimits: jest.fn(),
} }));
const mockProcess = jest.fn();
jest.mock("@/lib/transit/transit-service", () => ({ TransitService: {
  getInstance: () => ({ process: mockProcess }),
} }));

const params = new URLSearchParams({ origin: "35,139", destination: "36,140", time: "2026-07-18T09:30", isDeparture: "true", prioritizeSpeed: "false" });
const db = jest.mocked(dataManager);
function request(ip?: string) {
  const req = new NextRequest(`http://localhost/api/transit?type=route&${params}`);
  Object.defineProperty(req, "headers", { value: new Headers(ip ? { "x-forwarded-for": ip } : {}) });
  return req;
}

describe("APIとページの共通利用制限", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    db.init.mockResolvedValue(undefined);
    db.getRateLimitByKey.mockResolvedValue(null);
    db.clearRateLimits.mockResolvedValue(undefined);
    mockProcess.mockResolvedValue({ success: true, data: { journeys: [], stops: [] } });
  });
  it("GET・POSTとも既存の成功レスポンスと入力契約を保つ", async () => {
    const get = await GET(request("a"));
    const req = request("b");
    const query = { type: "route", origin: { lat: 35, lng: 139 }, destination: { lat: 36, lng: 140 }, time: "2026-07-18T09:30", isDeparture: true, prioritizeSpeed: false };
    Object.defineProperty(req, "json", { value: async () => query });
    const post = await POST(req);
    expect(await get.json()).toEqual({ success: true, data: { journeys: [], stops: [] } });
    expect(await post.json()).toEqual(await get.json());
    expect(mockProcess.mock.calls).toEqual([[query], [query]]);
    const [getKey, postKey] = db.incrementRateLimit.mock.calls.map(([key]) => key);
    expect(getKey).toMatch(/^[0-9a-f]{64}$/);
    expect(postKey).toMatch(/^[0-9a-f]{64}$/);
    expect(postKey).not.toBe(getKey);
  });
  it("POST上限でも既存の429契約を保ち計算しない", async () => {
    db.getRateLimitByKey.mockResolvedValue({ key: "a", count: 600, lastAccess: Date.now() });
    const response = await POST(request("a"));
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ success: false, error: "レート制限を超えました。1時間後に再度お試しください。", limitExceeded: true });
    expect(mockProcess).not.toHaveBeenCalled();
  });
  it("最初の転送IPごとに一度加算し、ヘッダーなしでは既存の既定IPを使う", async () => {
    await GET(request("192.0.2.1, 192.0.2.2"));
    await GET(request("192.0.2.1, 192.0.2.9"));
    await GET(request("192.0.2.3"));
    await GET(request());
    await GET(request(" ,proxy"));
    const keys = db.incrementRateLimit.mock.calls.map(([key]) => key);
    expect(keys).toHaveLength(5);
    keys.forEach((key) => expect(key).toMatch(/^[0-9a-f]{64}$/));
    expect(keys[0]).toBe(keys[1]);
    expect(new Set(keys).size).toBe(4);
  });
  it("600回は拒否し、599回は加算する", async () => {
    db.getRateLimitByKey.mockResolvedValue({ key: "192.0.2.1", count: 600, lastAccess: Date.now() });
    const denied = await GET(request("192.0.2.1"));
    expect(denied.status).toBe(429);
    expect(await denied.json()).toEqual({ success: false, error: "レート制限を超えました。1時間後に再度お試しください。", limitExceeded: true });
    expect(db.incrementRateLimit).not.toHaveBeenCalled();
    db.getRateLimitByKey.mockResolvedValue({ key: "192.0.2.1", count: 599, lastAccess: Date.now() });
    expect((await GET(request("192.0.2.1"))).status).toBe(200);
    expect(db.incrementRateLimit).toHaveBeenCalledTimes(1);
  });
  it("1時間を超えた窓だけリセットし一度加算する", async () => {
    jest.spyOn(Date, "now").mockReturnValue(10_000_000);
    db.getRateLimitByKey.mockResolvedValue({ key: "a", count: 600, lastAccess: 6_400_000 });
    expect((await GET(request("a"))).status).toBe(429);
    const [key] = db.getRateLimitByKey.mock.calls[0];
    db.getRateLimitByKey.mockResolvedValue({ key: "a", count: 600, lastAccess: 6_399_999 });
    expect((await GET(request("a"))).status).toBe(200);
    expect(db.resetRateLimit).toHaveBeenCalledWith(key);
    expect(db.incrementRateLimit).toHaveBeenCalledWith(key);
    jest.restoreAllMocks();
  });
  it.each(["init", "getRateLimitByKey", "incrementRateLimit", "resetRateLimit"] as const)("判定・加算の失敗も429にする: %s", async (method) => {
    if (method === "resetRateLimit") db.getRateLimitByKey.mockResolvedValue({ key: "a", count: 600, lastAccess: 0 });
    db[method].mockRejectedValue(new Error("db"));
    const response = await GET(request("a"));
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ success: false, error: "サーバーエラーが発生しました。しばらく経ってからお試しください。", limitExceeded: true });
  });
  it("ページ検索でも同じIP制限を一度だけ適用する", async () => {
    await searchRoutes(params, new Headers({ "x-forwarded-for": "192.0.2.4, proxy" }));
    const [key] = db.getRateLimitByKey.mock.calls[0];
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(db.incrementRateLimit).toHaveBeenCalledWith(key);
    db.getRateLimitByKey.mockResolvedValue({ key, count: 600, lastAccess: Date.now() });
    expect(await searchRoutes(params, new Headers({ "x-forwarded-for": "192.0.2.4" }))).toEqual({ status: "limited" });
  });
});
