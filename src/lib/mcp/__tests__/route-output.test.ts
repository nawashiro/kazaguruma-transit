jest.mock("server-only", () => ({}), { virtual: true });

import { mapRouteResultToOutput, stopsOf } from "../route-output";
import type { RouteResultViewModel } from "@/lib/transit/route-result-model";
import type { RouteNearbyToilets } from "@/lib/location/nearby-toilets";
import { routeOutputSchema } from "../schemas";

const QUERY = {
  origin: { lat: 35.68, lng: 139.76 },
  destination: { lat: 35.69, lng: 139.75 },
  time: "2026-07-18T09:30",
  isDeparture: true,
  prioritizeSpeed: false,
};

const URL = "https://kazaguruma-transit.nawashiro.dev/routes?origin=35.68,139.76";

const APP_URL = "https://kazaguruma-transit.nawashiro.dev";

const ROUTE_INFO: RouteResultViewModel = {
  hasRoute: true,
  type: "transfer",
  transfers: 1,
  durationMinutes: 38,
  originStop: {
    stopId: "STP_001",
    stopName: "神田駅",
    distance: 0.2,
    stop_lat: 35.691,
    stop_lon: 139.77,
    walkingTimeMinutes: 5,
  },
  destinationStop: {
    stopId: "STP_009",
    stopName: "区役所前",
    distance: 0.3,
    stop_lat: 35.693,
    stop_lon: 139.75,
    walkingTimeMinutes: 4,
  },
  originPlace: { role: "origin", label: "千代田区神田1番" },
  destinationPlace: {
    role: "destination",
    label: "千代田区役所",
    address: "千代田区九段南1丁目2番",
  },
  routes: [
    {
      routeId: "route-1",
      routeName: "麹町ルート",
      routeShortName: "麹町",
      routeLongName: "麹町ルート",
      routeColor: "#111111",
      routeTextColor: "#ffffff",
      departureTime: "09:35",
      arrivalTime: "09:50",
      transfers: [
        {
          transferStop: {
            stopId: "STP_005",
            stopName: "九段下",
            stopLat: 35.695,
            stopLon: 139.752,
          },
          nextRoute: {
            routeId: "route-2",
            routeName: "一番町ルート",
            routeShortName: "一番町",
            routeLongName: "一番町ルート",
            routeColor: "#222222",
            routeTextColor: "#ffffff",
            departureTime: "09:55",
            arrivalTime: "10:08",
          },
        },
      ],
    },
  ],
  originWalkMeters: 320,
  destinationWalkMeters: 240,
  originWalkHasSteps: true,
  destinationWalkHasSteepSlope: true,
  directWalkMeters: 700,
  directWalkHasSteps: false,
  directWalkHasSteepSlope: false,
  directWalkSuggestion: { walkMinutes: 21, walkMeters: 700 },
};

const TOILETS: RouteNearbyToilets = {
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
  byStopId: {
    STP_005: [
      {
        element: { type: "way", id: 2 },
        lat: 35.6951,
        lng: 139.7521,
        name: null,
        distanceMeters: 80,
        wheelchair: "limited",
        accessCustomers: true,
        fee: true,
        hasSteps: true,
        hasSteepSlope: false,
      },
    ],
  },
  destination: [],
};

describe("経路検索結果の出力への写し", () => {
  it("経路、乗換、徒歩の警告、直徒歩の提案、トイレ、車いす情報、URLを含める", () => {
    const output = mapRouteResultToOutput({
      routeInfo: ROUTE_INFO,
      query: QUERY,
      url: URL,
      nearbyToilets: TOILETS,
      facility: {
        id: "urn:uuid:00000000-0000-4000-8000-000000000001",
        name: "千代田区役所",
        lat: 35.69,
        lng: 139.75,
        relatedPages: [],
        osmElement: { type: "node", id: 99 },
        wheelchair: "yes",
      },
    });

    expect(routeOutputSchema.safeParse(output).success).toBe(true);
    expect(output.url).toBe(URL);
    expect(output.time).toEqual({
      requested: "2026-07-18T09:30",
      timeZone: "Asia/Tokyo",
      isDeparture: true,
      prioritizeSpeed: false,
    });
    expect(output.origin).toEqual({ label: "千代田区神田1番" });
    expect(output.destination).toEqual({
      label: "千代田区役所",
      address: "千代田区九段南1丁目2番",
    });
    expect(output.hasRoute).toBe(true);
    expect(output.type).toBe("transfer");
    expect(output.transfers).toBe(1);
    expect(output.journeys).toEqual([
      {
        departureTime: "09:35",
        arrivalTime: "10:08",
        durationMinutes: 38,
        transfers: 1,
        legs: [
          {
            fromStop: "神田駅",
            toStop: "九段下",
            routeName: "麹町ルート",
            routeShortName: "麹町",
            routeLongName: "麹町ルート",
            departureTime: "09:35",
            arrivalTime: "09:50",
          },
          {
            fromStop: "九段下",
            toStop: "区役所前",
            routeName: "一番町ルート",
            routeShortName: "一番町",
            routeLongName: "一番町ルート",
            departureTime: "09:55",
            arrivalTime: "10:08",
          },
        ],
      },
    ]);
    expect(output.walking).toEqual({
      origin: {
        meters: 320,
        hasSteps: true,
        hasSteepSlope: undefined,
        warning: undefined,
      },
      destination: {
        meters: 240,
        hasSteps: undefined,
        hasSteepSlope: true,
        warning: undefined,
      },
      direct: {
        meters: 700,
        hasSteps: false,
        hasSteepSlope: false,
        suggestion: { walkMinutes: 21, walkMeters: 700 },
      },
    });
    expect(output.toilets).toEqual([
      {
        name: "千代田区神田1番",
        toilets: TOILETS.origin,
      },
      {
        name: "九段下",
        toilets: TOILETS.byStopId.STP_005,
      },
    ]);
    const parsed = routeOutputSchema.parse(output);
    expect(parsed.toilets[0]?.toilets[0]).toMatchObject({ name: "公衆トイレA" });
    expect(parsed.toilets[1]?.toilets[0]).toMatchObject({ name: null });
    expect(output.destinationWheelchair).toEqual({
      name: "千代田区役所",
      facilityId: "urn:uuid:00000000-0000-4000-8000-000000000001",
      state: "全面",
      description: "入口には段がなく、全部の部屋に段がありません。",
      referenceUrl: "https://wheelmap.org/nodes/99",
    });
  });

  it("経路なしのときは理由と徒歩上限を返す", () => {
    const output = mapRouteResultToOutput({
      routeInfo: {
        hasRoute: false,
        type: "none",
        transfers: 0,
        routes: [],
        message: "経路が見つかりませんでした",
        originStop: { stopId: "unknown", stopName: "最寄りバス停", distance: 0 },
        destinationStop: {
          stopId: "unknown",
          stopName: "目的地最寄りバス停",
          distance: 0,
        },
        blockedBy: { field: "destination", meters: 939, limitMeters: 750 },
      },
      query: QUERY,
      url: URL,
    });

    expect(routeOutputSchema.safeParse(output).success).toBe(true);
    expect(output.hasRoute).toBe(false);
    expect(output.type).toBe("none");
    expect(output.journeys).toEqual([]);
    expect(output.message).toBe("経路が見つかりませんでした");
    expect(output.blockedBy).toEqual({
      field: "destination",
      meters: 939,
      limitMeters: 750,
    });
    expect(output.toilets).toEqual([]);
    expect(output.destinationWheelchair).toBeUndefined();
  });

  it("OSM要素の目的地から車いす情報を作る", () => {
    const output = mapRouteResultToOutput({
      routeInfo: ROUTE_INFO,
      query: QUERY,
      url: URL,
      osmDestination: { name: "神田神社", wheelchair: "limited" },
      osmElement: { type: "node", id: 3851695361 },
    });

    expect(output.destinationWheelchair).toEqual({
      name: "神田神社",
      state: "一部",
      description:
        "入口には最大7センチの1段の段差があります。ほとんどの部屋には段がありません。",
      referenceUrl: "https://wheelmap.org/nodes/3851695361",
    });
  });

  it("停留所のアドバイスを同じ形で出力に写す", () => {
    const stopAdvice = {
      url: `${APP_URL}/discussions`,
      fetchedAt: "2026-12-27T08:40:28.563Z",
      relays: ["wss://r1.example"],
      complete: true,
      advice: [
        {
          stop: "神田駅",
          content: "のりばで係員に声をかけてください。",
          evaluationStats: { positive: 3, negative: 1, total: 4, score: 0.5 },
          url: `${APP_URL}/discussions/naddr1bus`,
        },
      ],
    };

    const output = mapRouteResultToOutput({
      routeInfo: ROUTE_INFO,
      query: QUERY,
      url: URL,
      stopAdvice,
    });

    expect(routeOutputSchema.safeParse(output).success).toBe(true);
    expect(output.stopAdvice).toEqual(stopAdvice);
  });

  it("部分取得の理由があるアドバイスも写す", () => {
    const output = mapRouteResultToOutput({
      routeInfo: ROUTE_INFO,
      query: QUERY,
      url: URL,
      stopAdvice: {
        url: `${APP_URL}/discussions`,
        fetchedAt: "2026-12-27T08:40:28.563Z",
        relays: ["wss://r1.example"],
        complete: false,
        reason: "idle-timeout",
        advice: [],
      },
    });

    expect(routeOutputSchema.safeParse(output).success).toBe(true);
    expect(output.stopAdvice).toEqual({
      url: `${APP_URL}/discussions`,
      fetchedAt: "2026-12-27T08:40:28.563Z",
      relays: ["wss://r1.example"],
      complete: false,
      reason: "idle-timeout",
      advice: [],
    });
  });

  it("取得できないアドバイスも写す", () => {
    const output = mapRouteResultToOutput({
      routeInfo: ROUTE_INFO,
      query: QUERY,
      url: URL,
      stopAdvice: {
        url: `${APP_URL}/discussions`,
        fetchedAt: null,
        relays: [],
        complete: false,
        reason: "意見交換機能が無効のため取得しません。",
        advice: [],
      },
    });

    expect(routeOutputSchema.safeParse(output).success).toBe(true);
    expect(output.stopAdvice).toEqual(expect.objectContaining({ fetchedAt: null }));
  });

  it("経路がないときはアドバイスを写さない", () => {
    const output = mapRouteResultToOutput({
      routeInfo: {
        hasRoute: false,
        type: "none",
        transfers: 0,
        routes: [],
        message: "経路が見つかりませんでした",
        originStop: { stopId: "unknown", stopName: "最寄りバス停", distance: 0 },
        destinationStop: {
          stopId: "unknown",
          stopName: "目的地最寄りバス停",
          distance: 0,
        },
      },
      query: QUERY,
      url: URL,
      stopAdvice: {
        url: `${APP_URL}/discussions`,
        fetchedAt: "2026-12-27T08:40:28.563Z",
        relays: [],
        complete: true,
        advice: [],
      },
    });

    expect(output.stopAdvice).toBeUndefined();
    expect(routeOutputSchema.safeParse(output).success).toBe(true);
  });

  it("stopAdviceの形が不正なら出力契約に合わない", () => {
    const output = mapRouteResultToOutput({
      routeInfo: ROUTE_INFO,
      query: QUERY,
      url: URL,
    });

    expect(routeOutputSchema.safeParse(output).success).toBe(true);
    expect(
      routeOutputSchema.safeParse({
        ...output,
        stopAdvice: { url: `${APP_URL}/discussions`, fetchedAt: 123, relays: [], complete: true },
      }).success,
    ).toBe(false);
  });

  it("乗車・乗換・降車の停留所名を重複なく乗降順に集める", () => {
    expect(stopsOf(ROUTE_INFO)).toEqual(["神田駅", "九段下", "区役所前"]);
    expect(
      stopsOf({
        ...ROUTE_INFO,
        originStop: { stopId: "STP_001", stopName: "神田駅", distance: 0.2 },
        destinationStop: { stopId: "STP_001", stopName: "神田駅", distance: 0.2 },
        routes: [{ ...ROUTE_INFO.routes[0], transfers: [] }],
      }),
    ).toEqual(["神田駅"]);
    expect(
      stopsOf({
        ...ROUTE_INFO,
        originStop: { stopId: "none", stopName: "", distance: 0 },
        destinationStop: { stopId: "none", stopName: "区役所前", distance: 0 },
        routes: [],
      }),
    ).toEqual(["区役所前"]);
  });

  it("徒歩が遠い区間には警告の語を付ける", () => {
    const output = mapRouteResultToOutput({
      routeInfo: {
        ...ROUTE_INFO,
        originWalkMeters: 535,
        destinationWalkMeters: 120,
        originWalkHasSteps: undefined,
        destinationWalkHasSteepSlope: undefined,
      },
      query: QUERY,
      url: URL,
    });

    expect(output.walking.origin).toEqual({
      meters: 535,
      hasSteps: undefined,
      hasSteepSlope: undefined,
      warning: "バス停から遠い",
    });
    expect(output.walking.destination.warning).toBeUndefined();
  });
});
