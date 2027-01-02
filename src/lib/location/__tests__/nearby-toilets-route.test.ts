jest.mock("server-only", () => ({}), { virtual: true });

import {
  resetNearbyToiletCache,
  resolveRouteNearbyToilets,
  type RouteToiletInfo,
} from "../nearby-toilets";
import {
  TOILET_ARTIFACT_VERSION,
  type ToiletArtifact,
  type ToiletEntry,
} from "../toilet-artifact";
import {
  buildWalkGraph,
  type WalkGraph,
  type WalkNetworkArtifact,
} from "@/lib/transit/walk-network";
import { testWalkEnvelope } from "@/lib/transit/test-support/walk-network-envelope";

const CENTER = { lat: 35.69, lng: 139.75 };
const KM_PER_LAT = 111.195;

function point(northKm: number): { lat: number; lng: number } {
  return {
    lat: Math.round((CENTER.lat + northKm / KM_PER_LAT) * 1e6) / 1e6,
    lng: CENTER.lng,
  };
}

function makeGraph(): WalkGraph {
  const toMicro = (position: { lat: number; lng: number }): [number, number] => [
    Math.round(position.lat * 1e6),
    Math.round(position.lng * 1e6),
  ];
  const artifact: WalkNetworkArtifact = {
    ...testWalkEnvelope(),
    nodes: [0, 0.2, 0.4, 0.6].map((north, index) => [
      index + 1,
      ...toMicro(point(north)),
    ]),
    edges: [
      [1, 2],
      [2, 3],
      [3, 4],
    ],
    steps: [],
    steep: [],
  };
  return buildWalkGraph(artifact);
}

function toilet(
  id: number,
  northKm: number,
  hostKind: ToiletEntry["hostKind"] = "standalone",
): ToiletEntry {
  return {
    element: { type: "node", id },
    ...point(northKm),
    name: null,
    wheelchair: "no",
    accessCustomers: false,
    fee: false,
    hostKind,
  };
}

function artifact(): ToiletArtifact {
  return {
    version: TOILET_ARTIFACT_VERSION,
    generatedAt: "2026-12-01T00:00:00.000Z",
    osmExtractAt: "2026-11-30T00:00:00.000Z",
    inputsDigest: "abc",
    toilets: [toilet(10, 0), toilet(20, 0.2), toilet(30, 0.4), toilet(40, 0.6)],
  };
}

function routeInfo(overrides: Partial<RouteToiletInfo> = {}): RouteToiletInfo {
  const origin = point(0);
  const transfer = point(0.2);
  const destination = point(0.4);
  return {
    type: "transfer",
    originStop: {
      stopId: "origin-stop",
      stop_lat: origin.lat,
      stop_lon: origin.lng,
    },
    destinationStop: {
      stopId: "destination-stop",
      stop_lat: destination.lat,
      stop_lon: destination.lng,
    },
    routes: [
      {
        transfers: [
          {
            transferStop: {
              stopId: "transfer-stop",
              stopLat: transfer.lat,
              stopLon: transfer.lng,
            },
          },
        ],
      },
    ],
    ...overrides,
  };
}

function dependencies(graph = makeGraph()) {
  const loadArtifact = jest.fn(async () => artifact());
  const getGraph = jest.fn(() => graph);
  return { loadArtifact, getGraph, deps: { loadArtifact, getGraph } };
}

beforeEach(() => {
  resetNearbyToiletCache();
});

describe("resolveRouteNearbyToilets", () => {
  it("出発地と乗車・乗換・降車の各バス停と目的地からトイレを解決する", async () => {
    const { deps } = dependencies();

    const result = await resolveRouteNearbyToilets(
      routeInfo(),
      point(0),
      point(0.6),
      deps,
    );

    expect(result.origin.map((t) => t.element.id)).toEqual([10]);
    expect(result.byStopId["origin-stop"].map((t) => t.element.id)).toEqual([10]);
    expect(result.byStopId["transfer-stop"].map((t) => t.element.id)).toEqual([20]);
    expect(result.byStopId["destination-stop"].map((t) => t.element.id)).toEqual([30]);
    expect(result.destination.map((t) => t.element.id)).toEqual([40]);
  });

  it("同じバス停が複数回現れても一度だけ解決する", async () => {
    const { deps, loadArtifact } = dependencies();
    const same: RouteToiletInfo = routeInfo({
      routes: [
        {
          transfers: [
            {
              transferStop: {
                stopId: "transfer-stop",
                ...point(0.2),
                stopLat: point(0.2).lat,
                stopLon: point(0.2).lng,
              },
            },
          ],
        },
        {
          transfers: [
            {
              transferStop: {
                stopId: "transfer-stop",
                stopLat: point(0.2).lat,
                stopLon: point(0.2).lng,
              },
            },
          ],
        },
      ],
    });

    const result = await resolveRouteNearbyToilets(same, point(0), point(0.6), deps);

    expect(Object.keys(result.byStopId).sort()).toEqual([
      "destination-stop",
      "origin-stop",
      "transfer-stop",
    ]);
    expect(loadArtifact).toHaveBeenCalledTimes(1);
  });

  it("経路がないときはトイレ情報を読み込まない", async () => {
    const { deps, loadArtifact, getGraph } = dependencies();

    const result = await resolveRouteNearbyToilets(
      routeInfo({ type: "none", routes: [] }),
      point(0),
      point(0.6),
      deps,
    );

    expect(result).toEqual({ origin: [], byStopId: {}, destination: [] });
    expect(loadArtifact).not.toHaveBeenCalled();
    expect(getGraph).not.toHaveBeenCalled();
  });

  it("トイレ情報を読み込めないときは空を返す", async () => {
    const graph = makeGraph();
    const result = await resolveRouteNearbyToilets(
      routeInfo(),
      point(0),
      point(0.6),
      {
        loadArtifact: async () => null,
        getGraph: () => graph,
      },
    );

    expect(result).toEqual({ origin: [], byStopId: {}, destination: [] });
  });

  it("OSM要素を渡すと目的地と同じ施設の対象外トイレを含める", async () => {
    const { deps, loadArtifact } = dependencies();
    loadArtifact.mockResolvedValue({
      ...artifact(),
      toilets: [toilet(40, 0.6, "other")],
    });

    const result = await resolveRouteNearbyToilets(
      routeInfo(),
      point(0),
      point(0.6),
      { ...deps, placeElement: { type: "node", id: 40 } },
    );

    expect(result.origin).toEqual([]);
    expect(result.byStopId["origin-stop"]).toEqual([]);
    expect(result.byStopId["destination-stop"]).toEqual([]);
    expect(result.destination.map((t) => t.element.id)).toEqual([40]);
  });

  it("OSM要素を渡さない目的地では対象外のトイレを含めない", async () => {
    const { deps, loadArtifact } = dependencies();
    loadArtifact.mockResolvedValue({
      ...artifact(),
      toilets: [toilet(40, 0.6, "other")],
    });

    const result = await resolveRouteNearbyToilets(
      routeInfo(),
      point(0),
      point(0.6),
      deps,
    );

    expect(result.destination).toEqual([]);
  });
});
