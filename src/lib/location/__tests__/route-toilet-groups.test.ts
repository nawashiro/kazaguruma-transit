import {
  buildRouteToiletDirectory,
  type RouteToiletInfo,
} from "../route-toilet-groups";
import type { NearbyToilet, RouteNearbyToilets } from "../nearby-toilets";

function toilet(id: number, distanceMeters = 120): NearbyToilet {
  return {
    element: { type: "node", id },
    lat: 35.69,
    lng: 139.75,
    name: null,
    distanceMeters,
    wheelchair: "yes",
    accessCustomers: false,
    fee: false,
    hasSteps: false,
    hasSteepSlope: false,
  };
}

function routeInfo(): RouteToiletInfo {
  return {
    type: "transfer",
    originStop: { stopId: "origin-stop", stopName: "乗車バス停", distance: 0 },
    destinationStop: { stopId: "destination-stop", stopName: "降車バス停", distance: 0 },
    routes: [
      {
        routeId: "route-1",
        routeName: "路線1",
        routeShortName: "路線1",
        routeLongName: "路線1",
        routeColor: "000000",
        routeTextColor: "FFFFFF",
        transfers: [
          {
            transferStop: {
              stopId: "transfer-stop",
              stopName: "乗換バス停",
              stopLat: 35.695,
              stopLon: 139.755,
            },
            nextRoute: {
              routeId: "route-2",
              routeName: "路線2",
              routeShortName: "路線2",
              routeLongName: "路線2",
              routeColor: "000000",
              routeTextColor: "FFFFFF",
            },
          },
        ],
      },
    ],
  };
}

function nearby(): RouteNearbyToilets {
  return {
    origin: [toilet(5, 60)],
    byStopId: {
      "origin-stop": [toilet(1)],
      "transfer-stop": [toilet(2)],
      "destination-stop": [toilet(3)],
    },
    destination: [toilet(4, 200)],
  };
}

const ORIGIN = { lat: 35.69, lng: 139.75 };
const DESTINATION = { lat: 35.69, lng: 139.76 };

describe("buildRouteToiletDirectory", () => {
  it("出発地とバス停と目的地を表示順にまとめ、目次IDを返す", () => {
    const directory = buildRouteToiletDirectory(
      {
        ...routeInfo(),
        originPlace: { role: "origin", label: "出発地の施設" },
        destinationPlace: { role: "destination", label: "目的地の施設" },
      },
      ORIGIN,
      DESTINATION,
      nearby(),
    );

    expect(directory.groups.map((group) => group.name)).toEqual([
      "出発地の施設",
      "乗車バス停",
      "乗換バス停",
      "降車バス停",
      "目的地の施設",
    ]);
    expect(directory.groups.map((group) => group.heading)).toEqual([
      "出発地の施設の近く",
      "乗車バス停の近く",
      "乗換バス停の近く",
      "降車バス停の近く",
      "目的地の施設の近く",
    ]);
    expect(directory.groups.map((group) => group.id)).toEqual([
      "route-toilet-origin",
      "route-toilet-stop-0",
      "route-toilet-stop-1",
      "route-toilet-stop-2",
      "route-toilet-destination",
    ]);
    expect(directory.originLink).toBe("route-toilet-origin");
    expect(directory.stopLinks).toEqual({
      "origin-stop": "route-toilet-stop-0",
      "transfer-stop": "route-toilet-stop-1",
      "destination-stop": "route-toilet-stop-2",
    });
    expect(directory.destinationLink).toBe("route-toilet-destination");
  });

  it("トイレがない場所はまとめず、目次IDも作らない", () => {
    const directory = buildRouteToiletDirectory(
      routeInfo(),
      ORIGIN,
      DESTINATION,
      {
        origin: [],
        byStopId: {
          "origin-stop": [],
          "transfer-stop": [toilet(2)],
          "destination-stop": [],
        },
        destination: [],
      },
    );

    expect(directory.groups.map((group) => group.name)).toEqual(["乗換バス停"]);
    expect(directory.originLink).toBeUndefined();
    expect(directory.stopLinks).toEqual({ "transfer-stop": "route-toilet-stop-0" });
    expect(directory.destinationLink).toBeUndefined();
  });

  it("出発地名がなければ座標で表し、ルビを付けない", () => {
    const directory = buildRouteToiletDirectory(
      { ...routeInfo(), originPlace: undefined },
      ORIGIN,
      DESTINATION,
      { origin: [toilet(5)], byStopId: {}, destination: [] },
    );

    expect(directory.groups[0]).toMatchObject({
      name: "緯度: 35.690000, 経度: 139.750000",
      heading: "出発地の近く",
      ruby: false,
    });
  });

  it("目的地名がなければ座標で表し、ルビを付けない", () => {
    const directory = buildRouteToiletDirectory(
      { ...routeInfo(), destinationPlace: undefined },
      ORIGIN,
      DESTINATION,
      { origin: [], byStopId: {}, destination: [toilet(4)] },
    );

    expect(directory.groups[0]).toMatchObject({
      name: "緯度: 35.690000, 経度: 139.760000",
      heading: "目的地の近く",
      ruby: false,
    });
  });

  it("座標の表記だけの出発地は出発地の近くにする", () => {
    const directory = buildRouteToiletDirectory(
      {
        ...routeInfo(),
        originPlace: {
          role: "origin",
          label: "緯度: 35.690000, 経度: 139.750000",
        },
      },
      ORIGIN,
      DESTINATION,
      { origin: [toilet(5)], byStopId: {}, destination: [] },
    );

    expect(directory.groups[0]).toMatchObject({
      name: "緯度: 35.690000, 経度: 139.750000",
      heading: "出発地の近く",
    });
  });

  it("住所の目的地は住所にの近くを付ける", () => {
    const directory = buildRouteToiletDirectory(
      {
        ...routeInfo(),
        destinationPlace: { role: "destination", label: "千代田区麹町1丁目3番" },
      },
      ORIGIN,
      DESTINATION,
      { origin: [], byStopId: {}, destination: [toilet(4)] },
    );

    expect(directory.groups[0]).toMatchObject({
      name: "千代田区麹町1丁目3番",
      heading: "千代田区麹町1丁目3番の近く",
    });
  });

  it("地点索引の目的地名にはルビを付けない", () => {
    const directory = buildRouteToiletDirectory(
      {
        ...routeInfo(),
        destinationPlace: {
          role: "destination",
          label: "神田警察署",
          labelFromLocationIndex: true,
        },
      },
      ORIGIN,
      DESTINATION,
      { origin: [], byStopId: {}, destination: [toilet(4)] },
    );

    expect(directory.groups[0].ruby).toBe(false);
  });

  it("経路が無い、またはトイレ情報が無いときは空にする", () => {
    expect(
      buildRouteToiletDirectory(
        { ...routeInfo(), type: "none" },
        ORIGIN,
        DESTINATION,
        nearby(),
      ).groups,
    ).toEqual([]);
    expect(
      buildRouteToiletDirectory(routeInfo(), ORIGIN, DESTINATION, undefined).groups,
    ).toEqual([]);
  });
});
