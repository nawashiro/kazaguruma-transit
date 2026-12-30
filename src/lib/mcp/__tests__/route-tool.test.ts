jest.mock("server-only", () => ({}), { virtual: true });

import { runSearchRoute } from "../tools/route";
import { createDiscussionTools } from "../tools/discussions";
import type { DiscussionModerationSnapshot } from "@/lib/discussion/discussion-moderation-snapshot";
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

const getBusStopAdvice = jest.fn();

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
    getBusStopAdvice.mockReset();
    getBusStopAdvice.mockResolvedValue({
      url: "https://kazaguruma-transit.nawashiro.dev/discussions",
      fetchedAt: null,
      relays: [],
      complete: true,
      advice: [],
    });
  });

  it("座標で検索し、既定の出発・徒歩優先で既存の検索を呼ぶ", async () => {
    const output = await runSearchRoute({
      origin: { coordinates: { lat: 35, lng: 139 } },
      destination: { coordinates: { lat: 36, lng: 140 } },
      time: "2026-07-18T09:30",
    }, { getBusStopAdvice });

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
    }, { getBusStopAdvice });
    jest.mocked(searchRoutesCore).mockClear();
    const offset = await runSearchRoute({
      origin: { coordinates: { lat: 35, lng: 139 } },
      destination: { coordinates: { lat: 36, lng: 140 } },
      time: "2026-07-18T00:30:00Z",
    }, { getBusStopAdvice });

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
    }, { getBusStopAdvice });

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
    }, { getBusStopAdvice });

    expect(lastParams().get("origin")).toBe("35.68,139.76");
    expect(lastParams().has("origin_osm_type")).toBe(false);
  });

  it("場所名に一致する候補がなければエラーにする", async () => {
    search.mockReturnValue([]);

    await expect(
      runSearchRoute({
        origin: { name: "存在しない場所" },
        destination: { coordinates: { lat: 36, lng: 140 } },
      }, { getBusStopAdvice }),
    ).rejects.toThrow(/見つかりません/u);
    expect(searchRoutesCore).not.toHaveBeenCalled();
  });

  it("施設IDを目的地パラメーターとして渡す", async () => {
    await runSearchRoute({
      origin: { coordinates: { lat: 35, lng: 139 } },
      destination: { facilityId: FACILITY_ID },
    }, { getBusStopAdvice });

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
    }, { getBusStopAdvice });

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
      }, { getBusStopAdvice }),
    ).rejects.toThrow(/見つかりません/u);
  });

  it("OSM要素と座標をそれぞれのパラメーターで渡す", async () => {
    await runSearchRoute({
      origin: { osmElement: { type: "node", id: 123 } },
      destination: { osmElement: { type: "way", id: 456 } },
    }, { getBusStopAdvice });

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
    }, { getBusStopAdvice });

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
          name: "公衆トイレA",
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
    }, { getBusStopAdvice });

    expect(resolveRouteNearbyToilets).toHaveBeenCalledTimes(1);
    expect(output.destinationWheelchair).toEqual(
      expect.objectContaining({ name: "千代田区役所", state: "全面" }),
    );
    expect(output.toilets).toEqual([
      {
        name: "千代田区神田1番",
        toilets: [
          expect.objectContaining({
            element: { type: "node", id: 1 },
            name: "公衆トイレA",
          }),
        ],
      },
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
    }, { getBusStopAdvice });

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
      }, { getBusStopAdvice }),
    ).rejects.toThrow("検索条件が不足しているか、正しくありません。");
  });

  it("地点の指定が不正ならエラーにする", async () => {
    await expect(
      runSearchRoute({
        origin: {},
        destination: { coordinates: { lat: 36, lng: 140 } },
      }, { getBusStopAdvice }),
    ).rejects.toThrow(/地点の指定がありません/u);
  });

  it("日時が不正ならエラーにする", async () => {
    await expect(
      runSearchRoute({
        origin: { coordinates: { lat: 35, lng: 139 } },
        destination: { coordinates: { lat: 36, lng: 140 } },
        time: "2026-02-30T09:30",
      }, { getBusStopAdvice }),
    ).rejects.toThrow(/日時/u);
  });

  it("経路があるときは停留所名を渡してアドバイスを取得し、出力に含める", async () => {
    const adviceOutput = {
      url: "https://kazaguruma-transit.nawashiro.dev/discussions",
      fetchedAt: "2026-12-27T08:40:28.563Z",
      relays: ["wss://r1.example"],
      complete: true,
      advice: [
        {
          stop: "神田駅",
          content: "のりばで係員に声をかけてください。",
          evaluationStats: { positive: 3, negative: 1, total: 4, score: 0.5 },
          url: "https://kazaguruma-transit.nawashiro.dev/discussions/naddr1bus",
        },
      ],
    };
    getBusStopAdvice.mockResolvedValue(adviceOutput);

    const output = await runSearchRoute(
      {
        origin: { coordinates: { lat: 35, lng: 139 } },
        destination: { coordinates: { lat: 36, lng: 140 } },
      },
      { getBusStopAdvice },
    );

    expect(getBusStopAdvice).toHaveBeenCalledWith({ stops: ["神田駅", "区役所前"] });
    expect(output.stopAdvice).toEqual(adviceOutput);
  });

  it("経路がないときはアドバイスを取得しない", async () => {
    jest.mocked(searchRoutesCore).mockResolvedValue({
      status: "success" as const,
      query: QUERY,
      routeInfo: {
        ...ROUTE_INFO,
        hasRoute: false,
        type: "none" as const,
        routes: [],
        message: "経路が見つかりませんでした",
        originStop: { stopId: "unknown", stopName: "最寄りバス停", distance: 0 },
        destinationStop: { stopId: "unknown", stopName: "目的地最寄りバス停", distance: 0 },
      },
    });
    const output = await runSearchRoute(
      {
        origin: { coordinates: { lat: 35, lng: 139 } },
        destination: { coordinates: { lat: 36, lng: 140 } },
      },
      { getBusStopAdvice },
    );

    expect(getBusStopAdvice).not.toHaveBeenCalled();
    expect(output.stopAdvice).toBeUndefined();
  });

  it("search_routeで取得したアドバイスはget_bus_stop_adviceでもキャッシュから返す", async () => {
    const snapshot: DiscussionModerationSnapshot = {
      primaryEvents: [],
      moderatorRequestEvents: [],
      approvalEvents: [],
      relayUrls: ["wss://r1.example"],
      initialRelayUrls: ["wss://r1.example"],
      attemptedRelayUrls: ["wss://r1.example"],
      nextRelayUrls: [],
      successfulRelayUrls: ["wss://r1.example"],
      completionReason: "eose",
      approvalState: "approved",
    };
    const readBusStopSnapshot = jest.fn().mockResolvedValue(snapshot);
    const tools = createDiscussionTools({
      enabled: true,
      appUrl: "https://kazaguruma-transit.nawashiro.dev",
      config: {
        busStopDiscussionId: `34550:${"a".repeat(64)}:bus-stops`,
        discussionListNaddr: "",
        relays: [{ url: "wss://r1.example", read: true, write: false }],
      },
      readBusStopSnapshot,
      projectBusStop: () => ({
        posts: [],
        topPostsByStop: new Map([
          [
            "神田駅",
            {
              id: "post-1",
              content: "のりばで係員に声をかけてください。",
              authorPubkey: "b".repeat(64),
              discussionId: "34550:bus-stops",
              busStopTag: "神田駅",
              createdAt: 1_700_000_000,
              approved: true,
              evaluationStats: { positive: 3, negative: 1, total: 4, score: 0.5 },
              event: {
                id: "post-1",
                pubkey: "b".repeat(64),
                sig: "sig",
                created_at: 1_700_000_000,
                content: "のりばで係員に声をかけてください。",
                tags: [],
                kind: 1111,
              },
            },
          ],
        ]),
        evaluations: [],
      }),
      readEvaluations: jest.fn().mockResolvedValue([]),
      readDiscussions: jest.fn(),
      readDiscussionsById: jest.fn(),
      waitCapMs: 100,
    });

    const first = await runSearchRoute(
      {
        origin: { coordinates: { lat: 35, lng: 139 } },
        destination: { coordinates: { lat: 36, lng: 140 } },
      },
      { getBusStopAdvice: tools.getBusStopAdvice },
    );
    const second = await tools.getBusStopAdvice({ stops: ["神田駅", "区役所前"] });

    expect(readBusStopSnapshot).toHaveBeenCalledTimes(1);
    expect(first.stopAdvice?.advice).toEqual([
      expect.objectContaining({
        stop: "神田駅",
        content: "のりばで係員に声をかけてください。",
      }),
    ]);
    expect(second.advice).toEqual(first.stopAdvice?.advice);
  });

  it("アドバイスの取得が例外を投げても経路の結果は返す", async () => {
    getBusStopAdvice.mockRejectedValue(new Error("リレーに接続できません"));

    const output = await runSearchRoute(
      {
        origin: { coordinates: { lat: 35, lng: 139 } },
        destination: { coordinates: { lat: 36, lng: 140 } },
      },
      { getBusStopAdvice },
    );

    expect(getBusStopAdvice).toHaveBeenCalledTimes(1);
    expect(output.hasRoute).toBe(true);
    expect(output.stopAdvice).toBeUndefined();
  });
});
