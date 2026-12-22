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

const renderRouteSheet = jest.fn();

jest.mock("@/lib/pdf/route-sheet", () => ({
  renderRouteSheet: (...args: unknown[]) => renderRouteSheet(...args),
}));

jest.mock("@/lib/pdf/map-tiles", () => ({
  createTileFetcher: () => ({ tile: async () => Buffer.from(""), fetched: 0 }),
}));

jest.mock("@/lib/pdf/font-paths", () => ({
  resolvePrintFontDirectory: () => "/tmp/fonts",
}));

jest.mock("@/lib/pdf/tile-paths", () => ({
  PRINT_MAP_TIMEOUT_MS: 50,
  resolvePrintTileDirectory: () => "/tmp/tiles",
}));

const routeRequest = {
  originStop: {
    stopId: "origin",
    stopName: "出発",
    distance: 100,
    stop_lat: 35.6941,
    stop_lon: 139.7532,
  },
  destinationStop: {
    stopId: "destination",
    stopName: "到着",
    distance: 100,
    stop_lat: 35.6925,
    stop_lon: 139.7559,
  },
  routes: [
    {
      routeId: "000001",
      routeName: "麹町ルート",
      routeShortName: "",
      routeLongName: "麹町ルート",
      routeColor: "#000000",
      routeTextColor: "#ffffff",
    },
  ],
  type: "direct" as const,
  transfers: 0,
  originLat: 35.6901,
  originLng: 139.7499,
  destLat: 35.6999,
  destLng: 139.7601,
  walkPaths: {
    originToStop: [
      [139.7499, 35.6901],
      [139.7532, 35.6941],
    ] as Array<[number, number]>,
  },
};

async function callPost(body: unknown): Promise<Response> {
  const { POST } = await import("@/app/api/pdf/generate/route");
  const request = {
    json: async () => body,
  } as unknown as NextRequest;
  return POST(request);
}

describe("PDF生成APIの地図の失敗", () => {
  beforeEach(() => {
    renderRouteSheet.mockReset();
  });

  it("地図を描けないときはPDFを返さず、日本語のエラーを返す", async () => {
    renderRouteSheet.mockRejectedValue(
      new Error("地図タイルを取得できません: 503"),
    );

    const response = await callPost(routeRequest);

    expect(response.status).toBe(500);
    const body = (await response.json()) as { success: boolean; error: string };
    expect(body.success).toBe(false);
    expect(body.error).toContain("PDFを生成できませんでした");
    expect(response.headers.get("content-type")).not.toBe("application/pdf");
  });

  it("地図の描画が上限時間を超えたらエラーを返す", async () => {
    renderRouteSheet.mockImplementation(
      () => new Promise(() => undefined) as Promise<Buffer>,
    );

    const response = await callPost(routeRequest);

    expect(response.status).toBe(500);
    const body = (await response.json()) as { error: string };
    expect(body.error).toContain("PDFを生成できませんでした");
  });

  it("地図を描けたときはPDFを返す", async () => {
    renderRouteSheet.mockResolvedValue(Buffer.from("%PDF-1.7 test"));

    const response = await callPost(routeRequest);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("cache-control")).toBe("no-cache");
    expect(response.headers.get("content-disposition")).toContain(
      encodeURIComponent("出発"),
    );
    const options = renderRouteSheet.mock.calls[0][1] as {
      withMap: boolean;
      resolveToilets?: unknown;
    };
    expect(options.withMap).toBe(true);
    expect(options.resolveToilets).toBe(resolveNearbyToilets);
  });

  it("経路がないときは地図を作らずに1ページのPDFを返す", async () => {
    renderRouteSheet.mockResolvedValue(Buffer.from("%PDF-1.7 test"));

    const response = await callPost({
      ...routeRequest,
      type: "none",
      routes: [],
    });

    expect(response.status).toBe(200);
    const options = renderRouteSheet.mock.calls[0][1] as { withMap: boolean };
    expect(options.withMap).toBe(false);
  });

  it("必須データが欠けていれば400を返し、描画しない", async () => {
    const response = await callPost({ routes: [] });

    expect(response.status).toBe(400);
    expect(renderRouteSheet).not.toHaveBeenCalled();
  });

  it("JSONとして読めなければ400を返す", async () => {
    const { POST } = await import("@/app/api/pdf/generate/route");
    const request = {
      json: async () => {
        throw new Error("invalid");
      },
    } as unknown as NextRequest;

    const response = await POST(request);

    expect(response.status).toBe(400);
    expect(renderRouteSheet).not.toHaveBeenCalled();
  });
});
