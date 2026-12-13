import {
  createRouteResultViewModel,
  type RouteResultData,
} from "../route-result-model";

const ORIGIN = { lat: 35.69, lng: 139.75 };
const DESTINATION = { lat: 35.69, lng: 139.76 };

const journey = {
  from: "乗車バス停",
  to: "降車バス停",
  departure: "10:14:00",
  arrival: "11:03:00",
  duration: 49,
  transfers: 0,
  route: "ルート1",
};

function data(extra: Partial<RouteResultData> = {}): RouteResultData {
  return { journeys: [journey], stops: [], ...extra };
}

describe("createRouteResultViewModelの乗換情報", () => {
  it("区間の路線名と乗換停留所を、乗換を含む路線として組み立てる", () => {
    const view = createRouteResultViewModel(
      {
        journeys: [
          {
            ...journey,
            transfers: 1,
            segments: [
              {
                from: journey.from,
                to: "乗換バス停",
                departure: "10:14:00",
                arrival: "10:40:00",
                duration: 26,
                route: "ルート1",
                color: "112233",
                textColor: "FFFFFF",
              },
              {
                from: "乗換バス停",
                to: journey.to,
                departure: "10:45:00",
                arrival: "11:03:00",
                duration: 18,
                route: "ルート2",
              },
            ],
            transferInfo: {
              stop: "乗換バス停",
              waitTime: 5,
              location: { lat: 35.695, lng: 139.755 },
            },
          },
        ],
        stops: [],
      },
      ORIGIN,
      DESTINATION,
    );

    const route = view.routes[0];
    expect(route.routeName).toBe("ルート1");
    expect(route.routeColor).toBe("112233");
    expect(route.routeTextColor).toBe("FFFFFF");
    expect(route.transfers).toHaveLength(1);
    expect(route.transfers?.[0].transferStop.stopName).toBe("乗換バス停");
    expect(route.transfers?.[0].nextRoute.routeName).toBe("ルート2");
    expect(route.transfers?.[0].nextRoute.departureTime).toBe("10:45:00");
    expect(route.transfers?.[0].nextRoute.arrivalTime).toBe("11:03:00");
  });
});

describe("createRouteResultViewModelの徒歩距離", () => {
  it("区間ごとの徒歩距離をそのまま引き継ぐ", () => {
    const view = createRouteResultViewModel(
      data({ originWalkMeters: 537, destinationWalkMeters: 120 }),
      ORIGIN,
      DESTINATION,
    );

    expect(view.originWalkMeters).toBe(537);
    expect(view.destinationWalkMeters).toBe(120);
  });

  it("徒歩時間から距離を逆算しない", () => {
    const view = createRouteResultViewModel(
      data({
        stops: [
          {
            id: "origin-stop",
            name: journey.from,
            distance: 0.2,
            walkingTimeMinutes: 6,
          },
        ],
      }),
      ORIGIN,
      DESTINATION,
    );

    expect(view.originWalkMeters).toBeUndefined();
    expect(view.originStop.walkingTimeMinutes).toBe(6);
  });

  it("徒歩距離が無ければundefinedのままにする", () => {
    const view = createRouteResultViewModel(data(), ORIGIN, DESTINATION);

    expect(view.originWalkMeters).toBeUndefined();
    expect(view.destinationWalkMeters).toBeUndefined();
  });
});

describe("createRouteResultViewModelの坂", () => {
  it("区間ごとの坂の有無を引き継ぐ", () => {
    const view = createRouteResultViewModel(
      data({
        originWalkHasSteepSlope: true,
        destinationWalkHasSteepSlope: false,
      }),
      ORIGIN,
      DESTINATION,
    );

    expect(view.originWalkHasSteepSlope).toBe(true);
    expect(view.destinationWalkHasSteepSlope).toBe(false);
  });

  it("坂の情報が無ければundefinedのままにする", () => {
    const view = createRouteResultViewModel(data(), ORIGIN, DESTINATION);

    expect(view.originWalkHasSteepSlope).toBeUndefined();
    expect(view.destinationWalkHasSteepSlope).toBeUndefined();
  });

  it("経路が無いときも坂の有無を引き継ぐ", () => {
    const view = createRouteResultViewModel(
      {
        journeys: [],
        stops: [],
        blockedBy: { field: "destination", meters: 939, limitMeters: 750 },
        originWalkHasSteepSlope: true,
      },
      ORIGIN,
      DESTINATION,
    );

    expect(view.originWalkHasSteepSlope).toBe(true);
  });
});

describe("createRouteResultViewModelの階段", () => {
  it("区間ごとの階段の有無を引き継ぐ", () => {
    const view = createRouteResultViewModel(
      data({ originWalkHasSteps: true, destinationWalkHasSteps: false }),
      ORIGIN,
      DESTINATION,
    );

    expect(view.originWalkHasSteps).toBe(true);
    expect(view.destinationWalkHasSteps).toBe(false);
  });

  it("階段の情報が無ければundefinedのままにする", () => {
    const view = createRouteResultViewModel(data(), ORIGIN, DESTINATION);

    expect(view.originWalkHasSteps).toBeUndefined();
    expect(view.destinationWalkHasSteps).toBeUndefined();
  });

  it("経路が無いときも階段の有無を引き継ぐ", () => {
    const view = createRouteResultViewModel(
      {
        journeys: [],
        stops: [],
        blockedBy: { field: "destination", meters: 939, limitMeters: 750 },
        originWalkHasSteps: true,
      },
      ORIGIN,
      DESTINATION,
    );

    expect(view.originWalkHasSteps).toBe(true);
  });
});

describe("createRouteResultViewModelのblockedBy", () => {
  it("経路が無いときもblockedByを引き継ぐ", () => {
    const view = createRouteResultViewModel(
      { journeys: [], stops: [], blockedBy: { field: "destination", meters: 939, limitMeters: 750 } },
      ORIGIN,
      DESTINATION,
    );

    expect(view.hasRoute).toBe(false);
    expect(view.blockedBy).toEqual({
        field: "destination",
        meters: 939,
        limitMeters: 750,
      });
  });

  it("blockedByが無ければ欄を作らない", () => {
    const view = createRouteResultViewModel(
      { journeys: [], stops: [] },
      ORIGIN,
      DESTINATION,
    );

    expect(view.blockedBy).toBeUndefined();
  });

  it("経路があるときのblockedByも引き継ぐ", () => {
    const view = createRouteResultViewModel(
      data({ blockedBy: { field: "origin", meters: 800, limitMeters: 750 } }),
      ORIGIN,
      DESTINATION,
    );

    expect(view.hasRoute).toBe(true);
    expect(view.blockedBy).toEqual({
        field: "origin",
        meters: 800,
        limitMeters: 750,
      });
  });
});

describe("createRouteResultViewModelの直徒歩", () => {
  it("直徒歩の距離と障害を引き継ぐ", () => {
    const view = createRouteResultViewModel(
      data({
        directWalkMeters: 347.3,
        directWalkHasSteps: true,
        directWalkHasSteepSlope: false,
      }),
      ORIGIN,
      DESTINATION,
    );

    expect(view.directWalkMeters).toBe(347.3);
    expect(view.directWalkHasSteps).toBe(true);
    expect(view.directWalkHasSteepSlope).toBe(false);
  });

  it("直徒歩の値が無ければ欄を作らない", () => {
    const view = createRouteResultViewModel(data(), ORIGIN, DESTINATION);

    expect(view.directWalkMeters).toBeUndefined();
    expect(view.directWalkHasSteps).toBeUndefined();
    expect(view.directWalkHasSteepSlope).toBeUndefined();
  });

  it("経路が無いときも直徒歩を引き継ぐ", () => {
    const view = createRouteResultViewModel(
      {
        journeys: [],
        stops: [],
        blockedBy: { field: "destination", meters: 939, limitMeters: 750 },
        directWalkMeters: 900,
      },
      ORIGIN,
      DESTINATION,
    );

    expect(view.directWalkMeters).toBe(900);
  });
});

describe("createRouteResultViewModelの所要時間", () => {
  it("経路の所要時間を引き継ぐ", () => {
    const view = createRouteResultViewModel(data(), ORIGIN, DESTINATION);

    expect(view.durationMinutes).toBe(49);
  });

  it("経路がないときは所要時間を持たない", () => {
    const view = createRouteResultViewModel(
      { journeys: [], stops: [] },
      ORIGIN,
      DESTINATION,
    );

    expect(view.durationMinutes).toBeUndefined();
  });
});
