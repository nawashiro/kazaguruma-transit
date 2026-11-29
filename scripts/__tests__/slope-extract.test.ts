/** @jest-environment node */

import {
  SLOPE_GRADE,
  SLOPE_WINDOW_METERS,
  extractSteepEdges,
  type SlopeWay,
} from "../lib/slope-extract";

function edgeKey(a: number, b: number): string {
  return `${Math.min(a, b)}:${Math.max(a, b)}`;
}

/**
 * 一直線の道を作る。`segmentMeters`ごとに1ノード置き、標高は`elevations`で与える。
 * `edges`はその道が作るエッジの組。
 */
function straightWay(
  startId: number,
  segmentMeters: number,
  elevations: number[],
  tags: Record<string, string> = { highway: "footway" },
): {
  way: SlopeWay;
  elevation: (id: number) => number | undefined;
  edges: Set<string>;
  segmentMeters: number;
} {
  const refs = elevations.map((_, index) => startId + index);
  const byId = new Map<number, number>();
  refs.forEach((id, index) => byId.set(id, elevations[index]));
  const edges = new Set<string>();
  for (let index = 0; index + 1 < refs.length; index += 1) {
    edges.add(edgeKey(refs[index], refs[index + 1]));
  }
  return {
    way: {
      refs,
      tags,
      cumulativeMeters: refs.map((_, index) => index * segmentMeters),
    },
    elevation: (id) => byId.get(id),
    edges,
    segmentMeters,
  };
}

describe("定数", () => {
  it("窓は20メートル、勾配は8%とする", () => {
    expect(SLOPE_WINDOW_METERS).toBe(20);
    expect(SLOPE_GRADE).toBeCloseTo(0.08, 6);
  });
});

describe("extractSteepEdges", () => {
  it("8%を超える坂のエッジを坂にする", () => {
    // 5mごとに5ノード、全長20m。20mで2m上がるので勾配は10%。
    const fixture = straightWay(1, 5, [0, 0.5, 1, 1.5, 2]);
    const result = extractSteepEdges({
      ways: [fixture.way],
      edges: fixture.edges,
      elevationAt: fixture.elevation,
    });

    expect(result.steep).toEqual([
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
    ]);
    expect(result.stats.waysConsidered).toBe(1);
  });

  it("8%以下のゆるい坂は坂にしない", () => {
    // 20mで1m上がる。勾配は5%。
    const fixture = straightWay(1, 5, [0, 0.25, 0.5, 0.75, 1]);
    const result = extractSteepEdges({
      ways: [fixture.way],
      edges: fixture.edges,
      elevationAt: fixture.elevation,
    });

    expect(result.steep).toEqual([]);
  });

  it("全長が20メートルに満たない道は判定しない", () => {
    // 5mごとに4ノード、全長15m。5mで1mずつ上がるが、窓を作れない。
    const fixture = straightWay(1, 5, [0, 1, 2, 3]);
    const result = extractSteepEdges({
      ways: [fixture.way],
      edges: fixture.edges,
      elevationAt: fixture.elevation,
    });

    expect(result.steep).toEqual([]);
    expect(result.stats.waysTooShort).toBe(1);
  });

  it("階段の道は坂にしない", () => {
    const fixture = straightWay(1, 5, [0, 0.5, 1, 1.5, 2], {
      highway: "steps",
    });
    const result = extractSteepEdges({
      ways: [fixture.way],
      edges: fixture.edges,
      elevationAt: fixture.elevation,
    });

    expect(result.steep).toEqual([]);
  });

  it("トンネルの道は坂にしない", () => {
    const fixture = straightWay(1, 5, [0, 0.5, 1, 1.5, 2], {
      highway: "footway",
      tunnel: "yes",
    });
    const result = extractSteepEdges({
      ways: [fixture.way],
      edges: fixture.edges,
      elevationAt: fixture.elevation,
    });

    expect(result.steep).toEqual([]);
  });

  it("橋の道は坂にしない", () => {
    const fixture = straightWay(1, 5, [0, 0.5, 1, 1.5, 2], {
      highway: "footway",
      bridge: "yes",
    });
    const result = extractSteepEdges({
      ways: [fixture.way],
      edges: fixture.edges,
      elevationAt: fixture.elevation,
    });

    expect(result.steep).toEqual([]);
  });

  it("標高が取れないノードを含むエッジは坂にしない", () => {
    // 5mごとに10ノード、全長45m。5mで0.5mずつ上がるので勾配は10%。
    // ノード2の標高だけが取れない。
    const fixture = straightWay(1, 5, [
      0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5,
    ]);
    const result = extractSteepEdges({
      ways: [fixture.way],
      edges: fixture.edges,
      elevationAt: (id) => (id === 2 ? undefined : fixture.elevation(id)),
    });

    const steepKeys = new Set(result.steep.map(([a, b]) => `${a}:${b}`));
    // ノード2に接するエッジは、窓がすべて2をまたぐため坂にしない。
    expect(steepKeys.has("1:2")).toBe(false);
    expect(steepKeys.has("2:3")).toBe(false);
    // 2より後ろの窓だけで判定できる区間は坂になる。
    expect(steepKeys.has("4:5")).toBe(true);
  });

  it("ネットワークにないエッジは坂にしない", () => {
    const fixture = straightWay(1, 5, [0, 0.5, 1, 1.5, 2]);
    const result = extractSteepEdges({
      ways: [fixture.way],
      edges: new Set(["4:5"]),
      elevationAt: fixture.elevation,
    });

    expect(result.steep).toEqual([[4, 5]]);
  });
});

describe("窓をずらす", () => {
  it("坂の途中にある短いエッジも坂になる", () => {
    // 0.5mごとに41ノード、全長20m。後半10.5mで2m上がる。
    // 窓を1ノードずつずらすと、後半の短いエッジも窓に入る。
    const elevations = [
      ...new Array(20).fill(0),
      ...new Array(21).fill(0).map((_, index) => index * 0.1),
    ];
    const fixture = straightWay(1, 0.5, elevations);
    const result = extractSteepEdges({
      ways: [fixture.way],
      edges: fixture.edges,
      elevationAt: fixture.elevation,
    });

    const steepKeys = new Set(result.steep.map(([a, b]) => `${a}:${b}`));
    expect(steepKeys.has("21:22")).toBe(true);
    expect(result.steep.length).toBeGreaterThan(20);
  });

  it("窓の平均で判定し、1エッジの比では判定しない", () => {
    // 5mごとに5ノード、全長20m。標高は0, 0, 0, 0, 0.5。
    // 窓の平均は0.5m/20m=2.5%で坂ではない。1エッジだけを見ると
    // 4-5は0.5m/5m=10%になり、DEMの誤差を坂と読む。
    const fixture = straightWay(1, 5, [0, 0, 0, 0, 0.5]);
    const result = extractSteepEdges({
      ways: [fixture.way],
      edges: fixture.edges,
      elevationAt: fixture.elevation,
    });

    expect(result.steep).toEqual([]);
  });
});
