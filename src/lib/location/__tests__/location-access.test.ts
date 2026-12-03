const mockStopFindMany = jest.fn();

jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("@/lib/db/prisma", () => ({
  prisma: { stop: { findMany: (...args: unknown[]) => mockStopFindMany(...args) } },
}));

import { loadLocationAccess, type AccessStop } from "../location-access";
import {
  buildWalkGraph,
  prepareWalkSearch,
  walkLeg,
  type WalkGraph,
  type WalkNetworkArtifact,
} from "@/lib/transit/walk-network";
import { createGridWalkGraph } from "@/lib/transit/test-support/walk-network-fixture";
import { testWalkEnvelope } from "@/lib/transit/test-support/walk-network-envelope";

const CENTER = { lat: 35.69, lng: 139.75 };
const KM_PER_LAT_DEGREE = 111.195;
const KM_PER_LNG_DEGREE = 111.195 * Math.cos((CENTER.lat * Math.PI) / 180);

function grid(lat: number, lng: number): [number, number] {
  return [Math.round(lat * 1e6), Math.round(lng * 1e6)];
}

function point(northKm: number, eastKm: number): { lat: number; lng: number } {
  return {
    lat: CENTER.lat + northKm / KM_PER_LAT_DEGREE,
    lng: CENTER.lng + eastKm / KM_PER_LNG_DEGREE,
  };
}

/**
 * 施設から東へ200メートルの道と、北へ100メートルの地点Aへ遠回りで着く道。
 * 直線距離ではAが100メートルで近く、徒歩距離ではBが200メートルで近い。
 */
function detourArtifact(): WalkNetworkArtifact {
  const nodes: number[][] = [];
  const edges: Array<[number, number]> = [];
  let id = 1;
  const add = (northKm: number, eastKm: number): number => {
    const current = id;
    id += 1;
    const { lat, lng } = point(northKm, eastKm);
    nodes.push([current, ...grid(lat, lng)]);
    return current;
  };
  const connect = (a: number, b: number): void => {
    edges.push([Math.min(a, b), Math.max(a, b)]);
  };

  const facility = add(0, 0);
  const stopB = add(0, 0.2);
  connect(facility, stopB);
  // 遠回り: 西へ400メートル、北へ100メートル、東へ400メートルでAへ着く。
  let previous = add(0, -0.4);
  connect(facility, previous);
  const corner = add(0.1, -0.4);
  connect(previous, corner);
  previous = corner;
  for (let step = 1; step <= 50; step += 1) {
    const next = add(0.1, -0.4 + (step * 0.008));
    connect(previous, next);
    previous = next;
  }

  return {
    ...testWalkEnvelope(),
    nodes: nodes as [number, number, number][],
    edges,
    steps: [],
    steep: [],
  };
}

function stop(id: string, position: { lat: number; lng: number }): AccessStop {
  return { id, name: `停留所${id}`, lat: position.lat, lon: position.lng };
}

function walkLegOf(
  graph: WalkGraph,
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
) {
  return walkLeg(graph, prepareWalkSearch(graph, from), to);
}

beforeEach(() => {
  mockStopFindMany.mockReset();
});

describe("最寄り停留所の選択", () => {
  it("直線距離では近い停留所ではなく、徒歩距離が短い停留所を選ぶ", async () => {
    const graph = buildWalkGraph(detourArtifact());
    const facility = point(0, 0);
    const stops = [
      stop("A", point(0.1, 0)),
      stop("B", point(0, 0.2)),
    ];

    const access = await loadLocationAccess(facility, { stops, graph });

    expect(access?.stop.id).toBe("B");
    expect(access?.walkMeters).toBe(200);
  });

  it("上限の750メートルを超える停留所しかないときは欄を出さない", async () => {
    const graph = createGridWalkGraph(CENTER);
    const access = await loadLocationAccess(point(0, 0), {
      stops: [stop("far", point(0.8, 0))],
      graph,
    });

    expect(access).toBeNull();
  });

  it("停留所データを読めないときは欄を出さない", async () => {
    mockStopFindMany.mockRejectedValue(new Error("database is locked"));

    const access = await loadLocationAccess(point(0, 0));

    expect(access).toBeNull();
    expect(mockStopFindMany).toHaveBeenCalledTimes(1);
  });

  it("停留所がないときは欄を出さない", async () => {
    mockStopFindMany.mockResolvedValue([]);

    const access = await loadLocationAccess(point(0, 0));

    expect(access).toBeNull();
  });
});

describe("停留所から施設までの道のり", () => {
  it("階段を通る経路の障害を、walkLegの結果と同じく示す", async () => {
    const graph = createGridWalkGraph(CENTER, 1.5, 0.01, {
      stepsNorthFromColumn: 0,
    });
    const from = point(0, 0);
    const to = point(0.3, 0.2);
    const leg = walkLegOf(graph, from, to);

    const access = await loadLocationAccess(to, {
      stops: [stop("step", from)],
      graph,
    });

    expect(access?.hasSteps).toBe(true);
    expect(access?.hasSteps).toBe(leg?.containsSteps);
    expect(access?.hasSteepSlope).toBe(false);
    expect(access?.path.length).toBeGreaterThan(1);
  });

  it("階段を通らない経路の障害を示さない", async () => {
    const graph = createGridWalkGraph(CENTER, 1.5, 0.01, {
      stepsNorthFromColumn: 0,
    });
    const from = point(0, 0);
    const to = point(0, 0.2);
    const leg = walkLegOf(graph, from, to);

    const access = await loadLocationAccess(to, {
      stops: [stop("flat", from)],
      graph,
    });

    expect(leg?.containsSteps).toBe(false);
    expect(access?.hasSteps).toBe(false);
  });

  it("勾配8%超の坂を通る経路の障害を、walkLegの結果と同じく示す", async () => {
    const graph = createGridWalkGraph(CENTER, 1.5, 0.01, {
      steepNorthFromColumn: 0,
    });
    const from = point(0, 0);
    const to = point(0.3, 0.2);
    const leg = walkLegOf(graph, from, to);

    const access = await loadLocationAccess(to, {
      stops: [stop("slope", from)],
      graph,
    });

    expect(leg?.containsSteepSlope).toBe(true);
    expect(access?.hasSteepSlope).toBe(true);
    expect(access?.hasSteps).toBe(false);
  });
});
