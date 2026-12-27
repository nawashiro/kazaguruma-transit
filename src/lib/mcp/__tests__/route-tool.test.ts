jest.mock("server-only", () => ({}), { virtual: true });

import { runSearchRoute } from "../tools/route";
import { searchRoutesCore } from "@/lib/transit/search-routes";
import { resolveRouteNearbyToilets } from "@/lib/location/nearby-toilets";
import { getGeocodeSearcher } from "@/lib/location/geocode-searcher";
import { resolveDestinationFacility } from "@/lib/location/destination-facility-resolver";
import type { RouteResultViewModel } from "@/lib/transit/route-result-model";

jest.mock("@/lib/config/app-config", () => ({
  appConfig: { appUrl: "https://kazaguruma-transit.nawashiro.dev" },
}));

jest.mock("@/lib/transit/search-routes", () => ({
  searchRoutesCore: jest.fn(),
}));

jest.mock("@/lib/location/nearby-toilets", () => ({
  resolveRouteNearbyToilets: jest.fn(),
}));

jest.mock("@/lib/location/geocode-searcher", () => ({
  getGeocodeSearcher: jest.fn(),
}));

jest.mock("@/lib/location/destination-facility-resolver", () => ({
  resolveDestinationFacility: jest.fn(),
}));

const FACILITY_ID = "urn:uuid:00000000-0000-4000-8000-000000000001";

const ROUTE_INFO: RouteResultViewModel = {
  hasRoute: true,
  type: "direct",
  transfers: 0,
  durationMinutes: 20,
  originStop: { stopId: "STP_001", stopName: "神田駅", distance: 0.2 },
  destinationStop: { stopId: "STP_009", stopName: "区役所前", distance: 0.3 },
  originPlace: { role: "origin", label: "千代田区神田1番" },
  destinationPlace: { role: "destination", label: "千代田区役所" },
  routes: [
    {
      routeId: "route-1",
      routeName: "麹町ルート",
      routeShortName: "麹町",
      routeLongName: "麹町ルート",
      routeColor: "#111111",
      routeTextColor: "#ffffff",
      departureTime: "09:35",
      arrivalTime: "09:55",
    },
  ],
};

const QUERY = {
  origin: { lat: 35, lng: 139 },
  destination: { lat: 36, lng: 140 },
  time: "2026-07-18T09:30",
  isDeparture: true,
  prioritizeSpeed: false,
};

function searchSuccess(extra: Record<string, unknown> = {}) {
  return {
    status: "success" as const,
    query: QUERY,
    routeInfo: ROUTE_INFO,
    ...extra,
  };
}

function lastParams(): URLSearchParams {
  const call = jest.mocked(searchRoutesCore).mock.calls[0][0];
  return call;
}

const search = jest.fn();

describe("search_route ツール", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(getGeocodeSearcher).mockReturnValue({ search } as never);
    jest.mocked(searchRoutesCore).mockResolvedValue(searchSuccess());
    jest.mocked(resolveRouteNearbyToilets).mockResolvedValue({
      origin: [],
      byStopId: {},
      destination: [],
    });
  });

  it("座標で検索し、既定の出発・徒歩優先で既存の検索を呼ぶ", async () => {
    const output = await runSearchRoute({
      origin: { coordinates: { lat: 35, lng: 139 } },
      destination: { coordinates: { lat: 36, lng: 140 } },
      time: "2026-07-18T09:30",
    });

    expect(searchRoutesCore).toHaveBeenCalledTimes(1);
    const params = lastParams();
    expect(Object.fromEntries(params)).toEqual({
      origin: "35,139",
      destination: "36,140",
      time: "2026-07-18T09:30",
      isDeparture: "true",
      prioritizeSpeed: "false",
    });
    expect(output.url).toBe(
      "https://kazaguruma-transit.nawashiro.dev/routes?origin=35%2C139&destination=36%2C140&time=2026-07-18T09%3A30&isDeparture=true&prioritizeSpeed=false",
    );
    expect(output.time).toEqual({
      requested: "2026-07-18T09:30",
      timeZone: "Asia/Tokyo",
      isDeparture: true,
      prioritizeSpeed: false,
    });
    expect(output.hasRoute).toBe(true);
    expect(search).not.toHaveBeenCalled();
  });

  it("日本時間の壁時計文字列とオフセット付き日時が同じ検索条件になる", async () => {
    const wall = await runSearchRoute({
      origin: { coordinates: { lat: 35, lng: 139 } },
      destination: { coordinates: { lat: 36, lng: 140 } },
      time: "2026-07-18T09:30",
    });
    jest.mocked(searchRoutesCore).mockClear();
    const offset = await runSearchRoute({
      origin: { coordinates: { lat: 35, lng: 139 } },
      destination: { coordinates: { lat: 36, lng: 140 } },
      time: "2026-07-18T00:30:00Z",
    });

    expect(Object.fromEntries(lastParams())).toEqual(
      expect.objectContaining({ time: "2026-07-18T09:30" }),
    );
    expect(offset).toEqual({ ...wall, time: wall.time });
  });

  it("場所名を地点検索の最上位の候補に解決する", async () => {
    search.mockReturnValue([
      {
        name: "千代田区役所",
        address: "千代田区九段南1丁目2番",
        lat: 35.69,
        lng: 139.75,
        kind: "public",
        osmElement: { type: "node", id: 99 },
      },
    ]);

    await runSearchRoute({
      origin: { name: "千代田区役所" },
      destination: { name: "神田駅" },
    });

    const params = lastParams();
    expect(search).toHaveBeenCalledWith("千代田区役所");
    expect(search).toHaveBeenCalledWith("神田駅");
    expect(params.get("origin_osm_type")).toBe("node");
    expect(params.get("origin_osm_id")).toBe("99");
    expect(params.get("destination_osm_type")).toBe("node");
    expect(params.get("destination_osm_id")).toBe("99");
  });

  it("OSM要素を持たない候補は座標として渡す", async () => {
    search.mockReturnValue([
      { name: "ある町1番", address: "千代田区ある町1番", lat: 35.68, lng: 139.76, kind: "address" },
    ]);

    await runSearchRoute({
      origin: { name: "ある町" },
      destination: { coordinates: { lat: 36, lng: 140 } },
    });

    expect(lastParams().get("origin")).toBe("35.68,139.76");
    expect(lastParams().has("origin_osm_type")).toBe(false);
  });

  it("場所名に一致する候補がなければエラーにする", async () => {
    search.mockReturnValue([]);

    await expect(
      runSearchRoute({
        origin: { name: "存在しない場所" },
        destination: { coordinates: { lat: 36, lng: 140 } },
      }),
    ).rejects.toThrow(/見つかりません/u);
    expect(searchRoutesCore).not.toHaveBeenCalled();
  });

  it("施設IDを目的地パラメーターとして渡す", async () => {
    await runSearchRoute({
      origin: { coordinates: { lat: 35, lng: 139 } },
      destination: { facilityId: FACILITY_ID },
    });

    expect(lastParams().get("destination_0f05_id")).toBe(FACILITY_ID);
    expect(resolveDestinationFacility).not.toHaveBeenCalled();
  });

  it("出発地の施設IDは施設の座標に直して渡す", async () => {
    jest.mocked(resolveDestinationFacility).mockReturnValue({
      status: "success",
      facility: {
        id: FACILITY_ID,
        name: "千代田区役所",
        lat: 35.69,
        lng: 139.75,
        relatedPages: [],
        osmElement: { type: "node", id: 99 },
        wheelchair: "yes",
      },
    });

    await runSearchRoute({
      origin: { facilityId: FACILITY_ID },
      destination: { coordinates: { lat: 36, lng: 140 } },
    });

    expect(resolveDestinationFacility).toHaveBeenCalledWith(FACILITY_ID);
    expect(lastParams().get("origin")).toBe("35.69,139.75");
  });

  it("出発地の施設IDが見つからなければエラーにする", async () => {
    jest.mocked(resolveDestinationFacility).mockReturnValue({
      status: "not-found",
    });

    await expect(
      runSearchRoute({
        origin: { facilityId: FACILITY_ID },
        destination: { coordinates: { lat: 36, lng: 140 } },
      }),
    ).rejects.toThrow(/見つかりません/u);
  });

  it("OSM要素と座標をそれぞれのパラメーターで渡す", async () => {
    await runSearchRoute({
      origin: { osmElement: { type: "node", id: 123 } },
      destination: { osmElement: { type: "way", id: 456 } },
    });

    const params = lastParams();
    expect(params.get("origin_osm_type")).toBe("node");
    expect(params.get("origin_osm_id")).toBe("123");
    expect(params.get("destination_osm_type")).toBe("way");
    expect(params.get("destination_osm_id")).toBe("456");
  });

  it("到着時刻と速さ優先を渡す", async () => {
    await runSearchRoute({
      origin: { coordinates: { lat: 35, lng: 139 } },
      destination: { coordinates: { lat: 36, lng: 140 } },
      isDeparture: false,
      prioritizeSpeed: true,
    });

    expect(lastParams().get("isDeparture")).toBe("false");
    expect(lastParams().get("prioritizeSpeed")).toBe("true");
  });

  it("経路があるときだけ周辺トイレを取得し、目的地の車いす情報とトイレを出力する", async () => {
    jest.mocked(searchRoutesCore).mockResolvedValue(
      searchSuccess({
        facility: {
          id: FACILITY_ID,
          name: "千代田区役所",
          lat: 35.69,
          lng: 139.75,
          relatedPages: [],
          osmElement: { type: "node", id: 99 },
          wheelchair: "yes",
        },
      }),
    );
    jest.mocked(resolveRouteNearbyToilets).mockResolvedValue({
      origin: [
        {
          element: { type: "node", id: 1 },
          lat: 35.681,
          lng: 139.761,
          distanceMeters: 120,
          wheelchair: "yes",
          accessCustomers: false,
          fee: false,
          hasSteps: false,
          hasSteepSlope: false,
        },
      ],
      byStopId: {},
      destination: [],
    });

    const output = await runSearchRoute({
      origin: { coordinates: { lat: 35, lng: 139 } },
      destination: { coordinates: { lat: 36, lng: 140 } },
    });

    expect(resolveRouteNearbyToilets).toHaveBeenCalledTimes(1);
    expect(output.destinationWheelchair).toEqual(
      expect.objectContaining({ name: "千代田区役所", state: "全面" }),
    );
    expect(output.toilets).toEqual([
      { name: "千代田区神田1番", toilets: [expect.objectContaining({ element: { type: "node", id: 1 } })] },
    ]);
  });

  it("経路がないときは周辺トイレを取得しない", async () => {
    jest.mocked(searchRoutesCore).mockResolvedValue({
      status: "success" as const,
      query: QUERY,
      routeInfo: {
        ...ROUTE_INFO,
        hasRoute: false,
        type: "none" as const,
        routes: [],
        message: "経路が見つかりませんでした",
      },
    });

    const output = await runSearchRoute({
      origin: { coordinates: { lat: 35, lng: 139 } },
      destination: { coordinates: { lat: 36, lng: 140 } },
    });

    expect(resolveRouteNearbyToilets).not.toHaveBeenCalled();
    expect(output.toilets).toEqual([]);
  });

  it("検索のエラーをそのままエラーにする", async () => {
    jest.mocked(searchRoutesCore).mockResolvedValue({
      status: "error",
      message: "検索条件が不足しているか、正しくありません。",
    });

    await expect(
      runSearchRoute({
        origin: { coordinates: { lat: 35, lng: 139 } },
        destination: { coordinates: { lat: 36, lng: 140 } },
      }),
    ).rejects.toThrow("検索条件が不足しているか、正しくありません。");
  });

  it("地点の指定が不正ならエラーにする", async () => {
    await expect(
      runSearchRoute({
        origin: {},
        destination: { coordinates: { lat: 36, lng: 140 } },
      }),
    ).rejects.toThrow(/地点の指定がありません/u);
  });

  it("日時が不正ならエラーにする", async () => {
    await expect(
      runSearchRoute({
        origin: { coordinates: { lat: 35, lng: 139 } },
        destination: { coordinates: { lat: 36, lng: 140 } },
        time: "2026-02-30T09:30",
      }),
    ).rejects.toThrow(/日時/u);
  });
});
