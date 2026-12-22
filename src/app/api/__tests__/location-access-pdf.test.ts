/**
 * @jest-environment node
 */
import type { NextRequest } from "next/server";
import { resolveNearbyToilets } from "@/lib/location/nearby-toilets";

jest.mock("server-only", () => ({}), { virtual: true });

// next/jest の解決では NextResponse がコンストラクタとして使えないため、
// 実装が使う Response 継承の形だけを差し替える。
jest.mock("next/server", () => {
  const actual = jest.requireActual("next/server") as typeof import("next/server");
  class TestNextResponse extends Response {
    static json(body: unknown, init?: ResponseInit) {
      return new Response(JSON.stringify(body), {
        ...init,
        headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
      });
    }
  }
  return { ...actual, NextResponse: TestNextResponse };
});
jest.mock("@/lib/api/rate-limit-middleware", () => ({
  appRouterRateLimitMiddleware: async () => undefined,
}));

const renderLocationAccessSheet = jest.fn();

jest.mock("@/lib/pdf/location-sheet", () => ({
  renderLocationAccessSheet: (...args: unknown[]) =>
    renderLocationAccessSheet(...args),
}));

jest.mock("@/lib/pdf/map-tiles", () => ({
  createTileFetcher: () => ({ tile: async () => Buffer.from("") }),
}));

jest.mock("@/lib/pdf/font-paths", () => ({
  resolvePrintFontDirectory: () => "/tmp/fonts",
}));

jest.mock("@/lib/pdf/tile-paths", () => ({
  PRINT_MAP_TIMEOUT_MS: 50,
  resolvePrintTileDirectory: () => "/tmp/tiles",
}));

async function post(
  body: NextRequest,
): Promise<Response> {
  const { POST } = await import("@/app/api/pdf/location-access/route");
  return POST(body);
}

const sheetRequest = {
  facilityName: "千代田区役所",
  stopName: "区役所前",
  walkMeters: 320,
  hasSteps: true,
  hasSteepSlope: false,
  stop: { lat: 35.6941, lon: 139.7532 },
  facility: { lat: 35.694, lng: 139.753 },
  path: [
    [139.7532, 35.6941],
    [139.753, 35.694],
  ],
};

function request(body: unknown): NextRequest {
  return {
    json: async () => body,
    headers: new Headers({ "x-forwarded-for": "192.0.2.1" }),
  } as unknown as NextRequest;
}

beforeEach(() => {
  renderLocationAccessSheet.mockReset();
});

describe("場所のアクセス紙面のAPI", () => {
  it("要求を受け取り、PDFをダウンロードの応答として返す", async () => {
    renderLocationAccessSheet.mockResolvedValue(Buffer.from("%PDF-1.7 test"));

    const response = await post(request(sheetRequest));

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Content-Disposition")).toContain(
      "attachment;",
    );
    expect(
      decodeURIComponent(
        response.headers.get("Content-Disposition") ?? "",
      ),
    ).toContain("access_区役所前_to_千代田区役所.pdf");
    expect(renderLocationAccessSheet).toHaveBeenCalledWith(
      expect.objectContaining({
        facilityName: "千代田区役所",
        stopName: "区役所前",
        walkMeters: 320,
      }),
      expect.objectContaining({
        fontDirectory: "/tmp/fonts",
        tiles: expect.anything(),
      }),
    );
  });

  it("トイレの選択に既存の近隣トイレの処理を使い、外部へ要求しない", async () => {
    renderLocationAccessSheet.mockResolvedValue(Buffer.from("%PDF-1.7 test"));
    const fetchSpy = jest.spyOn(globalThis, "fetch");

    const response = await post(request(sheetRequest));

    expect(response.status).toBe(200);
    const options = renderLocationAccessSheet.mock.calls[0][1] as {
      resolveToilets?: unknown;
    };
    expect(options.resolveToilets).toBe(resolveNearbyToilets);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("必要な値が欠ける要求を400で拒否する", async () => {
    const withoutStop = { ...sheetRequest, stopName: undefined };

    const response = await post(request(withoutStop));

    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: string };
    expect(body.error).toContain("不足");
    expect(renderLocationAccessSheet).not.toHaveBeenCalled();
  });

  it("JSONとして読めない要求を400で拒否する", async () => {
    const brokenRequest = {
      json: async () => {
        throw new Error("invalid json");
      },
      headers: new Headers(),
    } as unknown as NextRequest;

    const response = await post(brokenRequest);

    expect(response.status).toBe(400);
    expect(renderLocationAccessSheet).not.toHaveBeenCalled();
  });

  it("地図を描けないときはPDFを返さず、日本語のエラーを返す", async () => {
    renderLocationAccessSheet.mockRejectedValue(new Error("tile failed"));

    const response = await post(request(sheetRequest));

    expect(response.status).toBe(500);
    expect(response.headers.get("Content-Type")).toContain("application/json");
    const body = (await response.json()) as { error: string };
    expect(body.error).toContain("地図を描画できなかった");
  });

  it("地図の描画が上限を超えたときはPDFを返さない", async () => {
    renderLocationAccessSheet.mockImplementation(
      () => new Promise(() => undefined),
    );

    const response = await post(request(sheetRequest));

    expect(response.status).toBe(500);
    const body = (await response.json()) as { error: string };
    expect(body.error).toContain("PDFを生成できませんでした");
  });
});
