import {
  buildWalkGraph,
  searchFrom,
  type WalkNetworkArtifact,
} from "../walk-network";
import { testWalkEnvelope } from "../test-support/walk-network-envelope";

const KM_PER_LAT_DEGREE = 111.195;
const KM_PER_LNG_DEGREE = 111.195 * Math.cos((35.695 * Math.PI) / 180);

function at(northKm: number, eastKm = 0): [number, number] {
  return [
    Math.round((35.695 + northKm / KM_PER_LAT_DEGREE) * 1e6),
    Math.round((139.755 + eastKm / KM_PER_LNG_DEGREE) * 1e6),
  ];
}

function artifact(): WalkNetworkArtifact {
  const north = at(0);
  return {
    ...testWalkEnvelope(),
    nodes: [
      [1, ...north],
      [2, ...at(0.01)],
      [3, ...at(0.02)],
      [4, ...at(0.01, 0.02)],
    ],
    edges: [
      [1, 2],
      [2, 3],
      [1, 4],
      [3, 4],
    ],
    steps: [[1, 2]],
    steep: [[3, 4]],
  };
}

describe("階段のエッジを通らない探索", () => {
  it("階段を避ける指定では、階段なしの経路を選ぶ", () => {
    const graph = buildWalkGraph(artifact());
    const source = graph.indexOfId.get(1) as number;
    const target = graph.indexOfId.get(3) as number;

    const normal = searchFrom(graph, source);
    const avoidSteps = searchFrom(graph, source, { avoidSteps: true });

    expect(normal.stepsOnPath[target]).toBe(1);
    expect(normal.distances[target]).toBeLessThan(0.021);
    expect(avoidSteps.stepsOnPath[target]).toBe(0);
    expect(avoidSteps.distances[target]).toBeGreaterThan(0.04);
  });

  it("階段を通らない経路の坂を判定する", () => {
    const graph = buildWalkGraph(artifact());
    const source = graph.indexOfId.get(1) as number;
    const target = graph.indexOfId.get(3) as number;

    const result = searchFrom(graph, source, { avoidSteps: true });

    expect(result.steepOnPath[target]).toBe(1);
  });

  it("階段以外に道が無ければ到達できない", () => {
    const graph = buildWalkGraph({
      ...testWalkEnvelope(),
      nodes: [
        [1, ...at(0)],
        [2, ...at(0.01)],
      ],
      edges: [[1, 2]],
      steps: [[1, 2]],
      steep: [],
    });
    const source = graph.indexOfId.get(1) as number;
    const target = graph.indexOfId.get(2) as number;

    const result = searchFrom(graph, source, { avoidSteps: true });

    expect(result.distances[target]).toBe(Number.POSITIVE_INFINITY);
  });
});
