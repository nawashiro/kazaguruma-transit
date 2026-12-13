const mockFindOptimalRoute = jest.fn();

jest.mock("server-only", () => ({}), { virtual: true });

jest.mock("../../db/prisma", () => ({
  prisma: { stop: { findMany: jest.fn() } },
}));

jest.mock("../route-algorithm", () => ({
  ...jest.requireActual("../route-algorithm"),
  TimeTableRouter: class {
    findOptimalRoute = mockFindOptimalRoute;
  },
}));

const mockWalkNetworkOptions: {
  stepsNorthFromColumn?: number;
  steepNorthFromColumn?: number;
} = {};

jest.mock("../walk-network", () => {
  const actual = jest.requireActual("../walk-network");
  const fixture = jest.requireActual("../test-support/walk-network-fixture");
  return {
    ...actual,
    getWalkNetwork: () =>
      fixture.createGridWalkGraph(
        { lat: 35.69, lng: 139.75 },
        1.5,
        0.01,
        mockWalkNetworkOptions,
      ),
  };
});

import { TransitService } from "../transit-service";
import { TRANSIT_PARAMS } from "../transit-params";
import type { TimeTableRouteResult } from "../route-algorithm";
import { gridPoint } from "../test-support/walk-network-fixture";
import { prisma } from "../../db/prisma";

const mockStopFindMany = prisma.stop.findMany as unknown as jest.Mock;

const origin = { lat: 35.6938, lng: 139.7504 };
const destination = { lat: 35.6938, lng: 139.7542 };
const fromPoint = gridPoint(origin, 0.1);
const toPoint = gridPoint(destination, 0.2);

function stopAt(
  id: string,
  base: { lat: number; lng: number },
  northKm: number,
  eastKm = 0,
): { id: string; name: string; lat: number; lon: number } {
  const point = gridPoint(base, northKm, eastKm);
  return { id, name: id, lat: point.lat, lon: point.lng };
}

const directRoute: TimeTableRouteResult = {
  nodes: [
    {
      stopId: "from-stop",
      stopName: "出発バス停",
      tripId: "trip1",
      routeId: "route1",
      routeName: "ルート1",
      arrivalTime: "10:00:00",
      departureTime: "10:29:00",
      stopSequence: 1,
      stopLat: fromPoint.lat,
      stopLon: fromPoint.lng,
    },
    {
      stopId: "to-stop",
      stopName: "目的バス停",
      tripId: "trip1",
      routeId: "route1",
      routeName: "ルート1",
      arrivalTime: "11:00:00",
      departureTime: "11:00:00",
      stopSequence: 2,
      stopLat: toPoint.lat,
      stopLon: toPoint.lng,
    },
  ],
  transfers: 0,
  totalDuration: 31,
  departure: "10:29:00",
  arrival: "11:00:00",
};

const transferRoute: TimeTableRouteResult = {
  nodes: [
    {
      ...directRoute.nodes[0],
      stopId: "from-stop",
      stopName: "出発バス停",
    },
    {
      ...directRoute.nodes[1],
      stopId: "transfer-stop",
      stopName: "乗換バス停",
      arrivalTime: "10:44:00",
      departureTime: "10:44:00",
    },
    {
      ...directRoute.nodes[1],
      stopId: "transfer-stop",
      stopName: "乗換バス停",
      arrivalTime: "10:46:00",
      departureTime: "10:46:00",
    },
    {
      ...directRoute.nodes[1],
      stopId: "to-stop",
      stopName: "目的バス停",
      arrivalTime: "10:55:00",
      departureTime: "10:55:00",
    },
  ],
  transfers: 1,
  totalDuration: 26,
  departure: "10:29:00",
  arrival: "10:55:00",
};

function search(
  prioritizeSpeed: boolean,
  isDeparture = true,
  queryDestination = destination,
  time = "2026-10-27T10:00",
  queryOrigin = origin,
) {
  return (
    TransitService.getInstance() as unknown as {
      searchRoute: (query: unknown) => Promise<{
        journeys: {
          transfers: number;
          arrival: string;
          walkingDistanceKm?: number;
          walkingTimeMinutes?: number;
        }[];
        stops: { id: string; distance: number }[];
        blockedBy?: { field: string; meters: number; limitMeters: number };
        originWalkMeters?: number;
        destinationWalkMeters?: number;
        originWalkHasSteps?: boolean;
        destinationWalkHasSteps?: boolean;
        originWalkHasSteepSlope?: boolean;
        destinationWalkHasSteepSlope?: boolean;
        directWalkMeters?: number;
        directWalkHasSteps?: boolean;
        directWalkHasSteepSlope?: boolean;
      }>;
    }
  ).searchRoute({
    origin: queryOrigin,
    destination: queryDestination,
    time,
    isDeparture,
    prioritizeSpeed,
  });
}

/** 停留所の組に対応する経路だけを返す。逆向きの組は便がないものとする。 */
function routeFor(
  routes: TimeTableRouteResult[],
  originStopId: string,
  destinationStopId: string,
): TimeTableRouteResult[] {
  return routes.filter(
    (route) =>
      route.nodes[0].stopId === originStopId &&
      route.nodes[route.nodes.length - 1].stopId === destinationStopId,
  );
}

/**
 * 乗車停留所ごとに乗車時刻の違う便を作る。到着は同じ時刻になる。
 * 徒歩時間の切り上げが候補ごとに違うことを再現するために使う。
 */
function departureFrom(
  stopId: string,
  departure: string,
  arrival: string,
): TimeTableRouteResult {
  return {
    ...directRoute,
    departure,
    arrival,
    nodes: [
      { ...directRoute.nodes[0], stopId, stopName: stopId },
      { ...directRoute.nodes[1], arrivalTime: arrival },
    ],
  };
}

/** 時刻表探索に渡された探索時刻を、GTFSの時刻表記へ変える。 */
function toGtfsTime(time: Date): string {
  return [time.getHours(), time.getMinutes(), time.getSeconds()]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

beforeEach(() => {
  jest.clearAllMocks();
  mockWalkNetworkOptions.stepsNorthFromColumn = undefined;
  mockWalkNetworkOptions.steepNorthFromColumn = undefined;
  mockStopFindMany.mockResolvedValue([
    stopAt("from-stop", origin, 0.1),
    stopAt("to-stop", destination, 0.2),
  ]);
  mockFindOptimalRoute.mockImplementation(
    (originStopId: string, destinationStopId: string) =>
      Promise.resolve(routeFor([directRoute], originStopId, destinationStopId)),
  );
});

describe("1つの探索での経路選択", () => {
  it("歩いてもいい場合も800メートルの徒歩を含む直通は選ばない", async () => {
    mockFindOptimalRoute.mockImplementation(
      (originStopId: string, destinationStopId: string) =>
        Promise.resolve(
          routeFor([directRoute], originStopId, destinationStopId),
        ),
    );
    // 停留所は原点の近くだけに置き、目的地は最寄り停留所から800メートル離す。
    // 0.95キロメートル北の目的地に対して、手前の停留所は850メートル離れる。
    const farDestination = gridPoint(origin, 0.95);
    mockStopFindMany.mockResolvedValue([
      stopAt("from-stop", origin, 0.1),
      stopAt("to-stop", origin, 0.15),
    ]);

    const result = await search(true, true, farDestination);

    expect(result.journeys).toEqual([]);
    expect(result.blockedBy?.field).toBe("destination");
    expect(result.blockedBy?.limitMeters).toBe(750);
    expect(result.blockedBy!.meters).toBeGreaterThan(750);
    expect(result.blockedBy!.meters).toBeLessThan(1500);
    expect(mockFindOptimalRoute).not.toHaveBeenCalled();
  });

  it("歩きたくない場合、750メートルを超える停留所は候補にしない", async () => {
    const farDestination = gridPoint(origin, 0, 1);
    mockStopFindMany.mockResolvedValue([
      stopAt("from-stop", origin, 0.1),
      stopAt("to-stop", farDestination, 0.8),
    ]);

    const result = await search(false, true, farDestination);

    expect(result.journeys).toEqual([]);
    expect(result.blockedBy).toEqual({
      field: "destination",
      meters: expect.any(Number),
      limitMeters: 750,
    });
    expect(result.blockedBy!.meters).toBeGreaterThan(750);
  });

  it("優先条件によって選ばれる経路が変わる", async () => {
    mockFindOptimalRoute.mockImplementation(
      (originStopId: string, destinationStopId: string) =>
        Promise.resolve(
          routeFor(
            [transferRoute, directRoute],
            originStopId,
            destinationStopId,
          ),
        ),
    );

    const walking = await search(false);
    const speedy = await search(true);

    expect(walking.journeys[0].transfers).toBe(0);
    expect(walking.journeys[0].arrival).toBe("11:00:00");
    expect(speedy.journeys[0].transfers).toBe(0);
    expect(speedy.journeys[0].arrival).toBe("11:00:00");
  });

  it("優先条件によって直通と乗換を選び分ける", async () => {
    const fastTransfer: TimeTableRouteResult = {
      ...transferRoute,
      departure: "10:03:00",
      arrival: "10:08:00",
      totalDuration: 5,
      nodes: [
        { ...transferRoute.nodes[0], arrivalTime: "10:03:00", departureTime: "10:03:00" },
        { ...transferRoute.nodes[1], arrivalTime: "10:05:00", departureTime: "10:05:00" },
        { ...transferRoute.nodes[2], arrivalTime: "10:06:00", departureTime: "10:06:00" },
        { ...transferRoute.nodes[3], arrivalTime: "10:08:00", departureTime: "10:08:00" },
      ],
    };
    const lateDirect: TimeTableRouteResult = {
      ...directRoute,
      departure: "10:03:00",
      arrival: "11:00:00",
      totalDuration: 57,
      nodes: [
        { ...directRoute.nodes[0], departureTime: "10:03:00" },
        { ...directRoute.nodes[1], arrivalTime: "11:00:00" },
      ],
    };
    mockFindOptimalRoute.mockImplementation(
      (originStopId: string, destinationStopId: string) =>
        Promise.resolve(
          routeFor([fastTransfer, lateDirect], originStopId, destinationStopId),
        ),
    );

    const walking = await search(false);
    const speedy = await search(true);

    expect(walking.journeys[0].transfers).toBe(0);
    expect(walking.journeys[0].arrival).toBe("11:00:00");
    expect(speedy.journeys[0].transfers).toBe(1);
    expect(speedy.journeys[0].arrival).toBe("10:08:00");
  });

  it("直通がなければ乗換を選ぶ", async () => {
    mockFindOptimalRoute.mockImplementation(
      (originStopId: string, destinationStopId: string) =>
        Promise.resolve(
          routeFor([transferRoute], originStopId, destinationStopId),
        ),
    );

    const result = await search(false);

    expect(result.journeys[0].transfers).toBe(1);
    expect(result.journeys[0].arrival).toBe("10:55:00");
  });

  it("両端の停留所に利用者地点からの直線距離を保持する", async () => {
    const result = await search(false);

    const originStopRow = result.stops.find((stop) => stop.id === "from-stop");
    const destStopRow = result.stops.find((stop) => stop.id === "to-stop");
    expect(originStopRow).toBeDefined();
    expect(destStopRow).toBeDefined();
    expect(originStopRow!.distance).toBeGreaterThan(0.09);
    expect(originStopRow!.distance).toBeLessThan(0.13);
    expect(destStopRow!.distance).toBeGreaterThan(0.18);
    expect(destStopRow!.distance).toBeLessThan(0.26);
  });

  it("区間ごとの徒歩距離をメートルで返す", async () => {
    const result = await search(false);

    expect(result.originWalkMeters).toBeCloseTo(109, 0);
    expect(result.destinationWalkMeters).toBeCloseTo(205, 0);
  });

  it("階段を通る徒歩区間を結果に含める", async () => {
    mockWalkNetworkOptions.stepsNorthFromColumn = -100;

    const result = await search(false);

    expect(result.originWalkHasSteps).toBe(true);
    expect(result.destinationWalkHasSteps).toBe(true);
  });

  it("坂を通る徒歩区間を結果に含める", async () => {
    mockWalkNetworkOptions.steepNorthFromColumn = -100;

    const result = await search(false);

    expect(result.originWalkHasSteepSlope).toBe(true);
    expect(result.destinationWalkHasSteepSlope).toBe(true);
  });

  it("坂を通らない徒歩区間は坂なしにする", async () => {
    const result = await search(false);

    expect(result.originWalkHasSteepSlope).toBe(false);
    expect(result.destinationWalkHasSteepSlope).toBe(false);
  });

  it("歩きたくない場合、階段を避けて歩ける停留所を選ぶ", async () => {
    // 出発地は階段格子の東端の列にある。真北20メートルの停留所へは階段2本を
    // 通る。階段を避けると西へ回る40メートルになる。北西30メートルの停留所へは
    // 階段を通らずに行ける。
    mockWalkNetworkOptions.stepsNorthFromColumn = 4;
    const stepOrigin = gridPoint({ lat: 35.69, lng: 139.75 }, 0.02, 0.04);
    const stepDestination = gridPoint({ lat: 35.69, lng: 139.75 }, 0.02, 0.5);
    mockStopFindMany.mockResolvedValue([
      stopAt("near-stop", stepOrigin, 0.02),
      stopAt("flat-stop", stepOrigin, 0.02, -0.01),
      stopAt("to-stop", stepDestination, 0),
    ]);
    mockFindOptimalRoute.mockImplementation(
      (originStopId: string, destinationStopId: string) =>
        Promise.resolve(
          destinationStopId === "to-stop" && originStopId !== "to-stop"
            ? [
                {
                  ...directRoute,
                  nodes: [
                    { ...directRoute.nodes[0], stopId: originStopId },
                    { ...directRoute.nodes[1], stopId: destinationStopId },
                  ],
                },
              ]
            : [],
        ),
    );
    const walking = await search(false, true, stepDestination, undefined, stepOrigin);
    const speedy = await search(true, true, stepDestination, undefined, stepOrigin);

    expect(walking.stops.find((stop) => stop.id === "flat-stop")).toBeDefined();
    expect(walking.stops.find((stop) => stop.id === "near-stop")).toBeUndefined();
    expect(walking.originWalkHasSteps).toBe(false);
    expect(walking.originWalkMeters).toBeCloseTo(30, 0);
    expect(speedy.stops.find((stop) => stop.id === "near-stop")).toBeDefined();
    expect(speedy.originWalkHasSteps).toBe(true);
    expect(speedy.originWalkMeters).toBeCloseTo(20, 0);
  });

  it("階段を通らない徒歩区間は階段なしにする", async () => {
    const result = await search(false);

    expect(result.originWalkHasSteps).toBe(false);
    expect(result.destinationWalkHasSteps).toBe(false);
  });

  it("徒歩距離と徒歩時間は重みを掛けない実測値で返す", async () => {
    const result = await search(false);

    const journey = result.journeys[0];
    const measuredKm =
      (result.originWalkMeters! + result.destinationWalkMeters!) / 1000;
    expect(journey.walkingDistanceKm).toBeCloseTo(measuredKm, 10);
    expect(journey.walkingTimeMinutes).toBe(
      Math.round(measuredKm / TRANSIT_PARAMS.WALKING_SPEED_KM_MIN),
    );
  });

  it("到着時刻指定では指定時刻までに着く候補だけを選ぶ", async () => {
    const lateRoute: TimeTableRouteResult = {
      ...directRoute,
      arrival: "11:05:00",
      nodes: [
        directRoute.nodes[0],
        { ...directRoute.nodes[1], arrivalTime: "11:05:00" },
      ],
    };
    mockFindOptimalRoute.mockImplementation(
      (originStopId: string, destinationStopId: string) =>
        Promise.resolve(
          routeFor(
            [transferRoute, lateRoute],
            originStopId,
            destinationStopId,
          ),
        ),
    );

    const result = await search(false, false, destination, "2026-10-27T11:00");

    expect(result.journeys).not.toEqual([]);
    expect(result.journeys[0].arrival <= "11:00:00").toBe(true);
  });

  it("到着時刻指定では、同費用なら到着の遅い便を選ぶ", async () => {
    const earlyRoute: TimeTableRouteResult = {
      ...directRoute,
      totalDuration: 11,
      departure: "10:29:00",
      arrival: "10:40:00",
      nodes: [
        { ...directRoute.nodes[0], departureTime: "10:29:00" },
        {
          ...directRoute.nodes[1],
          arrivalTime: "10:40:00",
          departureTime: "10:40:00",
        },
      ],
    };
    const onTimeRoute: TimeTableRouteResult = {
      ...directRoute,
      totalDuration: 11,
      departure: "10:44:00",
      arrival: "10:55:00",
      nodes: [
        { ...directRoute.nodes[0], departureTime: "10:44:00" },
        {
          ...directRoute.nodes[1],
          arrivalTime: "10:55:00",
          departureTime: "10:55:00",
        },
      ],
    };
    mockFindOptimalRoute.mockImplementation(
      (originStopId: string, destinationStopId: string) =>
        Promise.resolve(
          routeFor(
            [earlyRoute, onTimeRoute],
            originStopId,
            destinationStopId,
          ),
        ),
    );

    const result = await search(false, false, destination, "2026-10-27T11:00");

    expect(result.journeys).not.toEqual([]);
    expect(result.journeys[0].arrival).toBe("10:55:00");
  });
});

describe("最初の乗車までの待ち時間の測定", () => {
  // 出発地からの徒歩時間の端数が小さい停留所（2.981分、切り上げの捨て分0.019分）と、
  // 大きい停留所（20.081分、捨て分0.919分）を組にする。到着はどちらも同じ便にする。
  const nearStop = { id: "near-stop", northKm: 0.04, eastKm: 0.05 };
  const farStop = { id: "far-stop", northKm: 0.66, eastKm: 0 };
  const busDeparture = "10:30:00";
  const busArrival = "11:00:00";

  function useTwoOriginStops(): void {
    mockStopFindMany.mockResolvedValue([
      stopAt(nearStop.id, origin, nearStop.northKm, nearStop.eastKm),
      stopAt(farStop.id, origin, farStop.northKm, farStop.eastKm),
      stopAt("to-stop", destination, 0.2),
    ]);
    mockFindOptimalRoute.mockImplementation(
      (originStopId: string, destinationStopId: string) =>
        Promise.resolve(
          destinationStopId === "to-stop" &&
            (originStopId === nearStop.id || originStopId === farStop.id)
            ? [
                departureFrom(
                  originStopId,
                  busDeparture,
                  busArrival,
                ),
              ]
            : [],
        ),
    );
  }

  it("同じ便に乗る候補が並ぶとき、切り上げの端数が大きい遠い停留所を選ばない", async () => {
    useTwoOriginStops();

    const result = await search(true);

    expect(result.journeys).not.toEqual([]);
    expect(result.originWalkMeters).toBeCloseTo(99, 0);
  });

  it("便を探す時刻は切り上げたままにする", async () => {
    useTwoOriginStops();

    await search(true);

    const searchTimes = mockFindOptimalRoute.mock.calls.map((call) =>
      toGtfsTime(call[2] as Date),
    );
    // 近い停留所の徒歩は2.981分なので、探索は10時03分から始まる。
    // 切り上げをやめると10時02分台の便まで拾ってしまう。
    expect(searchTimes).toContain("10:03:00");
    expect(searchTimes.some((time) => time < "10:03:00")).toBe(false);
  });

  it("切り上げの端数がゼロの候補では待ちが現行と同じ値になる", async () => {
    // 出発地と停留所が同じ地点なら徒歩0分で、切り上げても端数は出ない。
    // 同じ便に乗る遠い停留所の候補が並んでも、待ちで負けないので近い方が残る。
    mockStopFindMany.mockResolvedValue([
      stopAt("origin-stop", origin, 0),
      stopAt(farStop.id, origin, farStop.northKm, farStop.eastKm),
      stopAt("to-stop", destination, 0.2),
    ]);
    mockFindOptimalRoute.mockImplementation(
      (originStopId: string, destinationStopId: string) =>
        Promise.resolve(
          destinationStopId === "to-stop" &&
            (originStopId === "origin-stop" || originStopId === farStop.id)
            ? [departureFrom(originStopId, busDeparture, busArrival)]
            : [],
        ),
    );

    const result = await search(true);

    expect(result.journeys).not.toEqual([]);
    expect(result.originWalkMeters).toBeCloseTo(0, 1);
  });
});

describe("直徒歩の計測", () => {
  it("出発地から目的地までの徒歩距離と障害を結果に含める", async () => {
    const result = await search(false);

    expect(result.directWalkMeters).toBeCloseTo(347, 0);
    expect(result.directWalkHasSteps).toBe(false);
    expect(result.directWalkHasSteepSlope).toBe(false);
  });

  it("直徒歩の経路が階段を通ると結果に含める", async () => {
    // 北向きのエッジをすべて階段にし、目的地を出発地の真北に置く。
    mockWalkNetworkOptions.stepsNorthFromColumn = -100;
    const northDestination = gridPoint(origin, 0.3);
    mockStopFindMany.mockResolvedValue([
      stopAt("from-stop", origin, 0.1),
      stopAt("to-stop", origin, 0.2),
    ]);

    const result = await search(false, true, northDestination);

    expect(result.directWalkMeters).toBeGreaterThan(300);
    expect(result.directWalkMeters).toBeLessThan(320);
    expect(result.directWalkHasSteps).toBe(true);
  });

  it("直徒歩の経路が坂を通ると結果に含める", async () => {
    mockWalkNetworkOptions.steepNorthFromColumn = -100;
    const northDestination = gridPoint(origin, 0.3);
    mockStopFindMany.mockResolvedValue([
      stopAt("from-stop", origin, 0.1),
      stopAt("to-stop", origin, 0.2),
    ]);

    const result = await search(false, true, northDestination);

    expect(result.directWalkHasSteepSlope).toBe(true);
  });

  it("徒歩ネットワークへ接続できない目的地では直徒歩を測らずに返す", async () => {
    const outside = { lat: 35.9, lng: 139.99 };

    const result = await search(false, true, outside);

    expect(result.journeys).toEqual([]);
    expect(result.directWalkMeters).toBeUndefined();
  });
});
