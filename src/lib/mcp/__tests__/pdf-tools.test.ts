/** @jest-environment node */
jest.mock("server-only", () => ({}), { virtual: true });

import {
  runGenerateLocationAccessPdf,
  runGenerateRoutePdf,
  type PdfToolDependencies,
} from "../tools/pdf";
const APP_URL = "https://kazaguruma-transit.nawashiro.dev";
const FACILITY_ID = "urn:uuid:00000000-0000-4000-8000-000000000001";

const ROUTE_SEARCH_RESULT = {
  status: "success" as const,
  query: {
    origin: { lat: 35, lng: 139 },
    destination: { lat: 36, lng: 140 },
    time: "2026-07-18T09:30",
    isDeparture: true,
    prioritizeSpeed: false,
  },
  routeInfo: {
    hasRoute: true,
    type: "direct" as const,
    transfers: 0,
    originStop: { stopId: "o", stopName: "神田駅", distance: 0.1, stop_lat: 35.69, stop_lon: 139.77 },
    destinationStop: { stopId: "d", stopName: "区役所前", distance: 0.2, stop_lat: 35.7, stop_lon: 139.75 },
    originPlace: { role: "origin" as const, label: "千代田区神田1番" },
    destinationPlace: { role: "destination" as const, label: "千代田区役所" },
    routes: [
      {
        routeId: "r1",
        routeName: "麹町ルート",
        routeShortName: "麹町",
        routeLongName: "麹町ルート",
        routeColor: "#111111",
        routeTextColor: "#ffffff",
        departureTime: "09:35",
        arrivalTime: "09:55",
      },
    ],
  },
};

function baseDeps(overrides: Partial<PdfToolDependencies> = {}): PdfToolDependencies {
  return {
    appUrl: APP_URL,
    searchRouteResult: jest.fn().mockResolvedValue(ROUTE_SEARCH_RESULT),
    memoData: jest.fn().mockResolvedValue(null),
    resolvePlace: jest.fn().mockResolvedValue({
      id: FACILITY_ID,
      name: "千代田区役所",
      lat: 35.69,
      lng: 139.75,
      access: {
        stop: { id: "STP_1", name: "区役所前", lat: 35.6901, lng: 139.7501 },
        facility: { lat: 35.69, lng: 139.75 },
        walkMeters: 320,
        hasSteps: true,
        hasSteepSlope: false,
        path: [[139.7501, 35.6901], [139.75, 35.69]],
      },
    }),
    renderRouteSheet: jest.fn().mockResolvedValue(Buffer.from("%PDF-1.7 route")),
    renderLocationAccessSheet: jest
      .fn()
      .mockResolvedValue(Buffer.from("%PDF-1.7 access")),
    createTiles: jest.fn().mockReturnValue({ tile: jest.fn() }),
    fontDirectory: "/tmp/fonts",
    mapTimeoutMs: 500,
    ...overrides,
  };
}

describe("経路の紙面PDFツール", () => {
  it("要約とapplication/pdfの埋め込みリソースを返す", async () => {
    const deps = baseDeps();
    const output = await runGenerateRoutePdf(deps, {
      origin: { coordinates: { lat: 35, lng: 139 } },
      destination: { coordinates: { lat: 36, lng: 140 } },
    });

    expect(deps.searchRouteResult).toHaveBeenCalledTimes(1);
    expect(output.content[0]).toEqual({
      type: "text",
      text: expect.stringContaining("神田駅"),
    });
    expect(output.content[1]).toEqual(
      expect.objectContaining({
        type: "resource",
        resource: expect.objectContaining({
          mimeType: "application/pdf",
          blob: Buffer.from("%PDF-1.7 route").toString("base64"),
          uri: expect.stringContaining("pdf"),
        }),
      }),
    );
    expect(output.url).toBe(
      `${APP_URL}/routes?origin=35%2C139&destination=36%2C140&time=2026-07-18T09%3A30&isDeparture=true&prioritizeSpeed=false`,
    );
    expect(deps.renderRouteSheet).toHaveBeenCalledWith(
      expect.objectContaining({
        originStop: expect.objectContaining({ stopName: "神田駅" }),
        type: "direct",
        selectedDateTime: "2026-07-18T09:30",
      }),
      expect.objectContaining({
        fontDirectory: "/tmp/fonts",
        withMap: true,
      }),
    );
  });

  it("地図を省く指定では地図なしの経路紙面にする", async () => {
    const deps = baseDeps();

    const output = await runGenerateRoutePdf(deps, {
      origin: { coordinates: { lat: 35, lng: 139 } },
      destination: { coordinates: { lat: 36, lng: 140 } },
      withMap: false,
    });

    const options = jest.mocked(deps.renderRouteSheet).mock.calls[0][1];
    expect(options.withMap).toBe(false);
    expect(output.content[0]).toEqual(
      expect.objectContaining({ text: expect.stringContaining("地図なし") }),
    );
  });

  it("経路検索が経路なしならPDFを作らずエラーにする", async () => {
    const deps = baseDeps({
      searchRouteResult: jest.fn().mockResolvedValue({
        ...ROUTE_SEARCH_RESULT,
        routeInfo: { ...ROUTE_SEARCH_RESULT.routeInfo, type: "none", hasRoute: false, routes: [] },
      }),
    });

    await expect(
      runGenerateRoutePdf(deps, {
        origin: { coordinates: { lat: 35, lng: 139 } },
        destination: { coordinates: { lat: 36, lng: 140 } },
      }),
    ).rejects.toThrow(/経路/u);
    expect(deps.renderRouteSheet).not.toHaveBeenCalled();
  });

  it("地図の描画に失敗したらPDFを返さずエラーにする", async () => {
    const deps = baseDeps({
      renderRouteSheet: jest.fn().mockRejectedValue(new Error("map failed")),
    });

    await expect(
      runGenerateRoutePdf(deps, {
        origin: { coordinates: { lat: 35, lng: 139 } },
        destination: { coordinates: { lat: 36, lng: 140 } },
      }),
    ).rejects.toThrow(/地図を描画できなかった/u);
  });

  it("地図の描画が上限時間を超えたらエラーにする", async () => {
    const deps = baseDeps({
      renderRouteSheet: jest.fn().mockImplementation(
        () => new Promise(() => undefined),
      ),
      mapTimeoutMs: 10,
    });

    await expect(
      runGenerateRoutePdf(deps, {
        origin: { coordinates: { lat: 35, lng: 139 } },
        destination: { coordinates: { lat: 36, lng: 140 } },
      }),
    ).rejects.toThrow(/PDFを生成できませんでした/u);
  });
});

describe("場所のアクセス紙面PDFツール", () => {
  it("場所IDからアクセス紙面を作り、要約とPDFを返す", async () => {
    const deps = baseDeps();

    const output = await runGenerateLocationAccessPdf(deps, { id: FACILITY_ID });

    expect(deps.resolvePlace).toHaveBeenCalledWith(FACILITY_ID);
    expect(deps.renderLocationAccessSheet).toHaveBeenCalledWith(
      expect.objectContaining({
        facilityName: "千代田区役所",
        stopName: "区役所前",
        walkMeters: 320,
        hasSteps: true,
      }),
      expect.objectContaining({ fontDirectory: "/tmp/fonts" }),
    );
    expect(output.content[0]).toEqual({
      type: "text",
      text: expect.stringContaining("区役所前"),
    });
    expect(output.content[1]).toEqual(
      expect.objectContaining({
        type: "resource",
        resource: expect.objectContaining({
          mimeType: "application/pdf",
          blob: Buffer.from("%PDF-1.7 access").toString("base64"),
        }),
      }),
    );
    expect(output.url).toBe(
      `${APP_URL}/locations/location-detail/${encodeURIComponent(FACILITY_ID)}`,
    );
  });

  it("最寄り停留所のない場所はPDFを返さずエラーにする", async () => {
    const deps = baseDeps({
      resolvePlace: jest.fn().mockResolvedValue({
        id: FACILITY_ID,
        name: "遠い場所",
        lat: 35.69,
        lng: 139.75,
        access: null,
      }),
    });

    await expect(
      runGenerateLocationAccessPdf(deps, { id: FACILITY_ID }),
    ).rejects.toThrow(/最寄り/u);
    expect(deps.renderLocationAccessSheet).not.toHaveBeenCalled();
  });

  it("存在しない場所はエラーにする", async () => {
    const deps = baseDeps({
      resolvePlace: jest.fn().mockResolvedValue(null),
    });

    await expect(
      runGenerateLocationAccessPdf(deps, { id: FACILITY_ID }),
    ).rejects.toThrow(/見つかりません/u);
  });

  it("地図の描画に失敗したらPDFを返さずエラーにする", async () => {
    const deps = baseDeps({
      renderLocationAccessSheet: jest.fn().mockRejectedValue(new Error("map")),
    });

    await expect(
      runGenerateLocationAccessPdf(deps, { id: FACILITY_ID }),
    ).rejects.toThrow(/地図を描画できなかった/u);
  });
});
