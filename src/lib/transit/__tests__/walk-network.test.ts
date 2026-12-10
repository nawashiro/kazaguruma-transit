import {
  buildWalkGraph,
  getWalkNetwork,
  haversineKm,
  loadWalkNetwork,
  parseWalkNetwork,
  resetWalkNetworkCache,
  searchFrom,
  searchFromMany,
  serializeWalkNetwork,
  snapToNetwork,
  walkDistanceKm,
  walkRoute,
  WALK_NETWORK_VERSION,
  type WalkNetworkArtifact,
} from "../walk-network";
import { testWalkEnvelope } from "../test-support/walk-network-envelope";

const KM_PER_LAT_DEGREE = 111.195;
const KM_PER_LNG_DEGREE = 111.195 * Math.cos((35.695 * Math.PI) / 180);

/** artifactは10^6倍した整数で座標を持つため、テストの点も同じ格子に載せる。 */
function at(northKm: number, eastKm = 0) {
  return {
    lat: Math.round((35.695 + northKm / KM_PER_LAT_DEGREE) * 1e6) / 1e6,
    lng: Math.round((139.755 + eastKm / KM_PER_LNG_DEGREE) * 1e6) / 1e6,
  };
}

function micro(point: { lat: number; lng: number }): [number, number] {
  return [Math.round(point.lat * 1e6), Math.round(point.lng * 1e6)];
}

/** ノードの並びに沿って歩いたときの、エッジの長さの和（キロメートル）。 */
function detourKm(
  graph: {
    indexOfId: Map<number, number>;
    latitude: Float64Array;
    longitude: Float64Array;
  },
  ...ids: number[]
): number {
  let total = 0;
  for (let index = 1; index < ids.length; index += 1) {
    const previous = graph.indexOfId.get(ids[index - 1]) as number;
    const current = graph.indexOfId.get(ids[index]) as number;
    total += haversineKm(
      { lat: graph.latitude[previous], lng: graph.longitude[previous] },
      { lat: graph.latitude[current], lng: graph.longitude[current] },
    );
  }
  return total;
}

/**
 * 1メートル間隔で北へ伸びる直線の道と、東へ伸びる枝を持つ。
 * ノード1が起点、ノード3が分岐点、ノード5が北の終点、ノード7が東の終点。
 */
function lineArtifact(): WalkNetworkArtifact {
  const points = [
    { id: 1, ...at(0) },
    { id: 2, ...at(0.01) },
    { id: 3, ...at(0.02) },
    { id: 4, ...at(0.03) },
    { id: 5, ...at(0.04) },
    { id: 6, ...at(0.03, 0.01) },
    { id: 7, ...at(0.03, 0.02) },
  ];
  const edges: Array<[number, number]> = [
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [4, 6],
    [6, 7],
  ];
  return {
    ...testWalkEnvelope(),
    nodes: points.map((point) => [point.id, ...micro(point)]),
    edges,
    steps: [],
    steep: [],
  };
}

/** `lineArtifact`のノード4から6への枝だけを階段にする。 */
function stepsArtifact(): WalkNetworkArtifact {
  return { ...lineArtifact(), steps: [[4, 6]] };
}

/** `lineArtifact`のノード1から2へのエッジだけを坂にする。 */
function steepArtifact(): WalkNetworkArtifact {
  return { ...lineArtifact(), steep: [[1, 2]] };
}

/** `lineArtifact`の東への枝（4から6）だけを坂にする。北への道は坂を含まない。 */
function steepBranchArtifact(): WalkNetworkArtifact {
  return { ...lineArtifact(), steep: [[4, 6]] };
}

/**
 * ノード1から3へ、東回り（2経由）と西回り（4経由）の2つの道がある。2つの道は
 * 経線について鏡写しで、長さは同じになる。東回りだけが階段である。
 */
function equalLengthArtifact(): WalkNetworkArtifact {
  const points = [
    { id: 1, ...at(0) },
    { id: 2, ...at(0.01, 0.005) },
    { id: 3, ...at(0.02) },
    { id: 4, ...at(0.01, -0.005) },
  ];
  return {
    ...testWalkEnvelope(),
    nodes: points.map((point) => [point.id, ...micro(point)]),
    edges: [
      [1, 2],
      [1, 4],
      [2, 3],
      [3, 4],
    ],
    steps: [
      [1, 2],
      [2, 3],
    ],
    steep: [],
  };
}

/** すべてのエッジが階段である一直線の道。階段の本数だけ費用が増える。 */
function stepsChainArtifact(): WalkNetworkArtifact {
  const points = [
    { id: 1, ...at(0) },
    { id: 2, ...at(0.01) },
    { id: 3, ...at(0.02) },
    { id: 4, ...at(0.03) },
  ];
  return {
    ...testWalkEnvelope(),
    nodes: points.map((point) => [point.id, ...micro(point)]),
    edges: [
      [1, 2],
      [2, 3],
      [3, 4],
    ],
    steps: [
      [1, 2],
      [2, 3],
      [3, 4],
    ],
    steep: [],
  };
}

/**
 * ノード1から5へ、20メートルずつの5本の道（100メートル、うち4本が階段）と、
 * ノード6を経由する147メートルの階段なしの道がある。迂回は48メートルである。
 */
function detourArtifact(): WalkNetworkArtifact {
  const points = [
    { id: 1, ...at(0) },
    { id: 2, ...at(0.03) },
    { id: 3, ...at(0.06) },
    { id: 4, ...at(0.09) },
    { id: 5, ...at(0.12) },
    { id: 6, ...at(0.12, 0.06) },
  ];
  return {
    ...testWalkEnvelope(),
    nodes: points.map((point) => [point.id, ...micro(point)]),
    edges: [
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [1, 6],
      [6, 5],
    ],
    steps: [
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
    ],
    steep: [],
  };
}

/** ノード1から2へ、階段1本の100メートルと、階段なしの3キロメートルの道がある。 */
function longDetourArtifact(): WalkNetworkArtifact {
  const points = [
    { id: 1, ...at(0) },
    { id: 2, ...at(0.1) },
    { id: 3, ...at(0.1, 3) },
  ];
  return {
    ...testWalkEnvelope(),
    nodes: points.map((point) => [point.id, ...micro(point)]),
    edges: [
      [1, 2],
      [1, 3],
      [3, 2],
    ],
    steps: [[1, 2]],
    steep: [],
  };
}

/** ノード1から3へ行く道は1本だけで、途中の2から3が階段である。 */
function stepsOnlyArtifact(): WalkNetworkArtifact {
  const points = [
    { id: 1, ...at(0) },
    { id: 2, ...at(0.01) },
    { id: 3, ...at(0.02) },
  ];
  return {
    ...testWalkEnvelope(),
    nodes: points.map((point) => [point.id, ...micro(point)]),
    edges: [
      [1, 2],
      [2, 3],
    ],
    steps: [[2, 3]],
    steep: [],
  };
}

describe("parseWalkNetwork", () => {
  it("正しいartifactを受け付ける", () => {
    const parsed = parseWalkNetwork(JSON.parse(serializeWalkNetwork(lineArtifact())));

    expect(parsed.nodes).toHaveLength(7);
    expect(parsed.edges).toHaveLength(6);
    expect(parsed.steps).toEqual([]);
  });

  it("階段エッジを読み取る", () => {
    const parsed = parseWalkNetwork(JSON.parse(serializeWalkNetwork(stepsArtifact())));

    expect(parsed.steps).toEqual([[4, 6]]);
  });

  it("versionが違えば拒否する", () => {
    expect(() =>
      parseWalkNetwork({
        ...testWalkEnvelope({ version: WALK_NETWORK_VERSION + 1 }),
        nodes: [],
        edges: [],
        steps: [],
      }),
    ).toThrow("version");

    expect(() =>
      parseWalkNetwork({
        ...testWalkEnvelope({ version: 2 }),
        nodes: [],
        edges: [],
        steps: [],
      }),
    ).toThrow("version");
  });

  it("nodesの要素が3つでなければ拒否する", () => {
    expect(() =>
      parseWalkNetwork({
        ...testWalkEnvelope(),
        nodes: [[1, 2]],
        edges: [],
        steps: [],
      }),
    ).toThrow("nodes[0]");
  });

  it("edgesの端点がnodesに無ければ拒否する", () => {
    expect(() =>
      parseWalkNetwork({
        ...testWalkEnvelope(),
        nodes: [[1, 35695000, 139755000]],
        edges: [[1, 2]],
        steps: [],
      }),
    ).toThrow("edges[0]");
  });

  it("同じノードIDの重複を拒否する", () => {
    expect(() =>
      parseWalkNetwork({
        ...testWalkEnvelope(),
        nodes: [
          [1, 35695000, 139755000],
          [1, 35695100, 139755000],
        ],
        edges: [],
        steps: [],
      }),
    ).toThrow("nodes に同じIDが2回現れます");
  });

  it("stepsがなければ拒否する", () => {
    expect(() =>
      parseWalkNetwork({
        ...testWalkEnvelope(),
        nodes: [[1, 35695000, 139755000]],
        edges: [],
      }),
    ).toThrow("steps");
  });

  it("stepsの端点がnodesに無ければ拒否する", () => {
    expect(() =>
      parseWalkNetwork({
        ...testWalkEnvelope(),
        nodes: [[1, 35695000, 139755000]],
        edges: [],
        steps: [[1, 2]],
      }),
    ).toThrow("steps[0]");
  });

  it("stepsの組がedgesになければ拒否する", () => {
    expect(() =>
      parseWalkNetwork({
        ...testWalkEnvelope(),
        nodes: [
          [1, 35695000, 139755000],
          [2, 35695100, 139755000],
        ],
        edges: [],
        steps: [[1, 2]],
      }),
    ).toThrow("steps[0]");
  });

  it("坂エッジを読み取る", () => {
    const parsed = parseWalkNetwork(
      JSON.parse(serializeWalkNetwork(steepArtifact())),
    );

    expect(parsed.steep).toEqual([[1, 2]]);
  });

  it("steepがなければ拒否する", () => {
    expect(() =>
      parseWalkNetwork({
        ...testWalkEnvelope(),
        nodes: [[1, 35695000, 139755000]],
        edges: [],
        steps: [],
      }),
    ).toThrow("steep");
  });

  it("steepの組がedgesになければ拒否する", () => {
    expect(() =>
      parseWalkNetwork({
        ...testWalkEnvelope(),
        nodes: [
          [1, 35695000, 139755000],
          [2, 35695100, 139755000],
        ],
        edges: [],
        steps: [],
        steep: [[1, 2]],
      }),
    ).toThrow("steep[0]");
  });

  it("steepの端点がnodesに無ければ拒否する", () => {
    expect(() =>
      parseWalkNetwork({
        ...testWalkEnvelope(),
        nodes: [[1, 35695000, 139755000]],
        edges: [],
        steps: [],
        steep: [[1, 2]],
      }),
    ).toThrow("steep[0]");
  });

  it("version 3のartifactを拒否する", () => {
    expect(() =>
      parseWalkNetwork({
        ...testWalkEnvelope({ version: 3 }),
        nodes: [[1, 35695000, 139755000]],
        edges: [],
        steps: [],
        steep: [],
      }),
    ).toThrow("version");
  });
});

describe("serializeWalkNetwork", () => {
  it("封筒を先頭に書き出す", () => {
    const text = serializeWalkNetwork(lineArtifact());
    const lines = text.split("\n");

    expect(lines[1]).toBe('  "version": 4,');
    expect(lines[2]).toBe('  "generatedAt": "2026-11-20T00:00:00.000Z",');
    expect(lines[3]).toBe('  "osmExtractAt": "2026-11-20T00:00:00.000Z",');
    expect(lines[4]).toBe('  "inputsDigest": "0123456789abcdef",');
  });

  it("1要素を1行に書き、IDの昇順に並べる", () => {
    const text = serializeWalkNetwork({
      ...testWalkEnvelope(),
      nodes: [
        [9, 35696000, 139755000],
        [1, 35695000, 139755000],
      ],
      edges: [[9, 1]],
      steps: [],
      steep: [],
    });
    const lines = text.split("\n");

    expect(lines).toContain("    [1,35695000,139755000],");
    expect(lines).toContain("    [9,35696000,139755000]");
    expect(lines).toContain("    [1,9]");
  });

  it("stepsを1要素1行で書き、IDの昇順に並べる", () => {
    const text = serializeWalkNetwork({
      ...testWalkEnvelope(),
      nodes: [
        [1, 35695000, 139755000],
        [2, 35695100, 139755000],
        [3, 35695200, 139755000],
      ],
      edges: [
        [1, 2],
        [2, 3],
      ],
      steps: [
        [2, 3],
        [1, 2],
      ],
      steep: [],
    });
    const stepSection = text.split('"steps": [')[1];
    const stepLines = stepSection
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.startsWith("["));

    expect(stepLines).toEqual(["[1,2],", "[2,3]"]);
  });

  it("steepを1要素1行で書き、IDの昇順に並べる", () => {
    const text = serializeWalkNetwork({
      ...testWalkEnvelope(),
      nodes: [
        [1, 35695000, 139755000],
        [2, 35695100, 139755000],
        [3, 35695200, 139755000],
      ],
      edges: [
        [1, 2],
        [2, 3],
      ],
      steps: [],
      steep: [
        [2, 3],
        [1, 2],
      ],
    });
    const steepSection = text.split('"steep": [')[1];
    const steepLines = steepSection
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.startsWith("["));

    expect(steepLines).toEqual(["[1,2],", "[2,3]"]);
  });

  it("読み戻すと同じ内容になる", () => {
    const artifact = lineArtifact();
    const roundTripped = parseWalkNetwork(
      JSON.parse(serializeWalkNetwork(artifact)),
    );

    expect(roundTripped.nodes).toEqual(
      [...artifact.nodes].sort((first, second) => first[0] - second[0]),
    );
    expect(roundTripped.edges).toEqual(
      [...artifact.edges].sort((first, second) => first[0] - second[0] || first[1] - second[1]),
    );
    expect(roundTripped.steps).toEqual(artifact.steps);
    expect(roundTripped.steep).toEqual(artifact.steep);
  });
});

describe("buildWalkGraph", () => {
  it("エッジを両方向の隣接リストにする", () => {
    const graph = buildWalkGraph(lineArtifact());
    const offsets = Array.from(graph.offsets);

    expect(offsets).toHaveLength(8);
    expect(offsets[7]).toBe(12);
  });

  it("エッジの長さを座標から計算する", () => {
    const graph = buildWalkGraph(lineArtifact());
    const from = graph.indexOfId.get(1) as number;
    const to = graph.indexOfId.get(2) as number;
    const edge = Array.from(
      { length: graph.offsets[from + 1] - graph.offsets[from] },
      (_, index) => graph.offsets[from] + index,
    ).find((index) => graph.targets[index] === to) as number;

    expect(graph.weights[edge]).toBeCloseTo(0.01, 4);
  });
});

describe("snapToNetwork", () => {
  it("最寄りのノードと距離を返す", () => {
    const graph = buildWalkGraph(lineArtifact());
    const snap = snapToNetwork(graph, at(0.02, 0.0004));

    expect(graph.indexOfId.get(3)).toBe(snap.node);
    expect(snap.km).toBeGreaterThan(0);
    expect(snap.km).toBeLessThan(0.05);
  });

  it("ノードの上にある点は距離0になる", () => {
    const graph = buildWalkGraph(lineArtifact());

    expect(snapToNetwork(graph, at(0.02)).km).toBeCloseTo(0, 9);
  });
});

describe("searchFrom", () => {
  it("分岐を越えて遠いノードまでの距離を返す", () => {
    const graph = buildWalkGraph(lineArtifact());
    const source = graph.indexOfId.get(1) as number;
    const north = graph.indexOfId.get(5) as number;
    const east = graph.indexOfId.get(7) as number;
    const { distances } = searchFrom(graph, source);

    expect(distances[north]).toBeCloseTo(0.04, 4);
    expect(distances[east]).toBeCloseTo(0.05, 4);
  });

  it("上限を超える距離を打ち切る", () => {
    const graph = buildWalkGraph(lineArtifact());
    const source = graph.indexOfId.get(1) as number;
    const east = graph.indexOfId.get(7) as number;
    const { distances } = searchFrom(graph, source, { limitKm: 0.045 });

    expect(distances[east]).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("searchFromMany", () => {
  it("複数の種から各ノードへ最も近い種までの距離を返す", () => {
    const graph = buildWalkGraph(lineArtifact());
    const west = graph.indexOfId.get(1) as number;
    const eastEnd = graph.indexOfId.get(7) as number;
    const north = graph.indexOfId.get(5) as number;

    const { distances, owners } = searchFromMany(graph, [
      { node: west, km: 0 },
      { node: eastEnd, km: 0 },
    ]);

    expect(distances[west]).toBeCloseTo(0, 9);
    expect(distances[eastEnd]).toBeCloseTo(0, 9);
    expect(distances[north]).toBeCloseTo(0.03, 4);
    expect(owners[north]).toBe(1);
  });

  it("種の接続区間を距離に含める", () => {
    const graph = buildWalkGraph(lineArtifact());
    const west = graph.indexOfId.get(1) as number;

    const { distances } = searchFromMany(graph, [{ node: west, km: 0.01 }]);

    expect(distances[west]).toBeCloseTo(0.01, 9);
  });

  it("上限を超える距離を打ち切る", () => {
    const graph = buildWalkGraph(lineArtifact());
    const west = graph.indexOfId.get(1) as number;
    const eastEnd = graph.indexOfId.get(7) as number;

    const { distances, owners } = searchFromMany(
      graph,
      [{ node: west, km: 0 }],
      { limitKm: 0.045 },
    );

    expect(distances[eastEnd]).toBe(Number.POSITIVE_INFINITY);
    expect(owners[eastEnd]).toBe(-1);
  });
});

describe("walkRoute", () => {
  it("通過したノードを順に並べた折れ線を返す", () => {
    const graph = buildWalkGraph(lineArtifact());
    const route = walkRoute(graph, at(0), at(0.03, 0.02));

    expect(route).not.toBeNull();
    const path = (route as NonNullable<typeof route>).path;
    expect(path.length).toBeGreaterThanOrEqual(3);
  });

  it("折れ線の両端は道の上のノードで、地点そのものを含まない", () => {
    const graph = buildWalkGraph(lineArtifact());
    // ノード1の東へ約40メートル離れた地点から歩き始める。
    const start = { lat: at(0).lat, lng: at(0).lng + 0.04 / KM_PER_LNG_DEGREE };
    const route = walkRoute(graph, start, at(0.03, 0.02));

    expect(route).not.toBeNull();
    const path = (route as NonNullable<typeof route>).path;
    const nodeCoordinates = new Set(
      Array.from(graph.longitude, (lng, node) => `${lng},${graph.latitude[node]}`),
    );
    expect(path.every(([lng, lat]) => nodeCoordinates.has(`${lng},${lat}`))).toBe(true);
    expect(path).not.toContainEqual([start.lng, start.lat]);
    expect(path[path.length - 1]).toEqual([at(0.03, 0.02).lng, at(0.03, 0.02).lat]);
  });

  it("同じノードに接続する2地点の折れ線は1点になる", () => {
    const graph = buildWalkGraph(lineArtifact());
    // ノード3の東西3メートル。どちらも最寄りはノード3になる。
    const from = { lat: at(0.02).lat, lng: at(0.02).lng - 0.003 / KM_PER_LNG_DEGREE };
    const to = { lat: at(0.02).lat, lng: at(0.02).lng + 0.003 / KM_PER_LNG_DEGREE };

    const route = walkRoute(graph, from, to);

    expect(route).not.toBeNull();
    expect((route as NonNullable<typeof route>).path).toEqual([
      [at(0.02).lng, at(0.02).lat],
    ]);
  });

  it("同じノードに接続する2地点の徒歩距離は直線距離になる", () => {
    const graph = buildWalkGraph(lineArtifact());
    // ノード3の西側、10メートルと3メートル。どちらも最寄りはノード3になる。
    const from = { lat: at(0.02).lat, lng: at(0.02).lng - 0.01 / KM_PER_LNG_DEGREE };
    const to = { lat: at(0.02).lat, lng: at(0.02).lng - 0.003 / KM_PER_LNG_DEGREE };

    const distance = walkRoute(graph, from, to)?.distanceKm as number;

    // 接続区間を足すとノード3を経由して13メートルになる。2地点は直接7メートル離れている。
    expect(haversineKm(from, to)).toBeCloseTo(0.007, 3);
    expect(distance).toBeCloseTo(haversineKm(from, to), 9);
  });

  it("停留所自身の座標から同じ停留所までの徒歩距離は0になる", () => {
    const graph = buildWalkGraph(lineArtifact());
    // ノード3の東へ5メートル離れた停留所。それでも最寄りはノード3である。
    const stop = { lat: at(0.02).lat, lng: at(0.02).lng + 0.005 / KM_PER_LNG_DEGREE };

    const distance = walkRoute(graph, stop, stop)?.distanceKm as number;

    expect(distance).toBe(0);
    expect(distance).toBeLessThan(0.1);
  });

  it("同じノードに接続する2地点の徒歩距離は直線距離になる", () => {
    const graph = buildWalkGraph(lineArtifact());
    const route = walkRoute(graph, at(0), at(0.03, 0.02));

    expect((route as NonNullable<typeof route>).distanceKm).toBeGreaterThan(
      haversineKm(at(0), at(0.03, 0.02)),
    );
  });

  it("折れ線を求めないときは座標列を返さない", () => {
    const graph = buildWalkGraph(lineArtifact());
    const route = walkRoute(graph, at(0), at(0.03, 0.02), { path: false });

    expect((route as NonNullable<typeof route>).path).toEqual([]);
    expect((route as NonNullable<typeof route>).distanceKm).toBeGreaterThan(0);
  });

  it("向きを入れ替えても距離が同じになる", () => {
    const graph = buildWalkGraph(lineArtifact());
    const forward = walkRoute(graph, at(0), at(0.03, 0.02))?.distanceKm;
    const backward = walkRoute(graph, at(0.03, 0.02), at(0))?.distanceKm;

    expect(forward).toBeCloseTo(backward as number, 9);
  });
});

describe("buildWalkGraphの階段", () => {
  it("階段エッジの両方向を階段にし、ほかのエッジを階段にしない", () => {
    const graph = buildWalkGraph(stepsArtifact());
    const from = graph.indexOfId.get(4) as number;
    const to = graph.indexOfId.get(6) as number;
    const north = graph.indexOfId.get(5) as number;
    const edgeTo = (node: number, target: number) =>
      Array.from(
        { length: graph.offsets[node + 1] - graph.offsets[node] },
        (_, index) => graph.offsets[node] + index,
      ).find((edge) => graph.targets[edge] === target) as number;

    expect(graph.steps[edgeTo(from, to)]).toBe(1);
    expect(graph.steps[edgeTo(to, from)]).toBe(1);
    expect(graph.steps[edgeTo(from, north)]).toBe(0);
  });
});

describe("探索の階段判定", () => {
  it("同じ長さの2つの経路", () => {
    const graph = buildWalkGraph(equalLengthArtifact());
    const source = graph.indexOfId.get(1) as number;
    const target = graph.indexOfId.get(3) as number;
    const { stepsOnPath } = searchFrom(graph, source, {
      stepPenaltyKm: 0.04,
    });

    expect(stepsOnPath[target]).toBe(0);
  });

  it("短い迂回で階段を避けられる", () => {
    const graph = buildWalkGraph(detourArtifact());
    const source = graph.indexOfId.get(1) as number;
    const target = graph.indexOfId.get(5) as number;
    const { distances, stepsOnPath } = searchFrom(graph, source, {
      stepPenaltyKm: 0.04,
    });

    expect(stepsOnPath[target]).toBe(0);
    expect(distances[target]).toBeCloseTo(detourKm(graph, 1, 6, 5), 9);
  });

  it("ペナルティが小さければ短い階段経路を選ぶ", () => {
    const graph = buildWalkGraph(detourArtifact());
    const source = graph.indexOfId.get(1) as number;
    const target = graph.indexOfId.get(5) as number;
    const { distances, stepsOnPath } = searchFrom(graph, source, {
      stepPenaltyKm: 0.008,
    });

    expect(stepsOnPath[target]).toBe(1);
    expect(distances[target]).toBeCloseTo(detourKm(graph, 1, 2, 3, 4, 5), 9);
  });

  it("表示する徒歩距離は迂回の重みを含まない", () => {
    const graph = buildWalkGraph(detourArtifact());
    const source = graph.indexOfId.get(1) as number;
    const target = graph.indexOfId.get(5) as number;
    const detour = detourKm(graph, 1, 6, 5);
    const { distances } = searchFrom(graph, source, { stepPenaltyKm: 0.04 });

    // 階段2本ぶんの80メートルを足した値は表示しない。
    expect(distances[target]).toBeCloseTo(detour, 9);
    expect(distances[target]).toBeLessThan(detour + 0.08);
  });

  it("迂回が長すぎるときは階段を通る", () => {
    const graph = buildWalkGraph(longDetourArtifact());
    const source = graph.indexOfId.get(1) as number;
    const target = graph.indexOfId.get(2) as number;
    const { distances, stepsOnPath } = searchFrom(graph, source, {
      stepPenaltyKm: 0.04,
    });

    expect(stepsOnPath[target]).toBe(1);
    expect(distances[target]).toBeCloseTo(detourKm(graph, 1, 2), 9);
  });

  it("階段を通らない経路がない", () => {
    const graph = buildWalkGraph(stepsChainArtifact());
    const source = graph.indexOfId.get(1) as number;
    const end = graph.indexOfId.get(4) as number;
    const { distances, stepsOnPath } = searchFrom(graph, source, {
      stepPenaltyKm: 0.04,
    });

    expect(stepsOnPath[end]).toBe(1);
    expect(distances[end]).toBeCloseTo(detourKm(graph, 1, 2, 3, 4), 9);
  });

  it("階段を通る経路しかない", () => {
    const graph = buildWalkGraph(stepsOnlyArtifact());
    const source = graph.indexOfId.get(1) as number;
    const target = graph.indexOfId.get(3) as number;
    const { stepsOnPath } = searchFrom(graph, source);

    expect(stepsOnPath[target]).toBe(1);
  });

  it("表示する距離に階段のペナルティを含めない", () => {
    const graph = buildWalkGraph(stepsChainArtifact());
    const source = graph.indexOfId.get(1) as number;
    const end = graph.indexOfId.get(4) as number;
    const { distances } = searchFrom(graph, source);

    // 1メートルずつ3本の階段を歩く。費用は3mm増えるが、距離は3メートルのまま。
    expect(distances[end]).toBeCloseTo(0.03, 4);
  });

  it("上限は階段のペナルティを含まない距離で判定する", () => {
    const graph = buildWalkGraph(stepsChainArtifact());
    const source = graph.indexOfId.get(1) as number;
    const end = graph.indexOfId.get(4) as number;
    const actual = searchFrom(graph, source).distances[end];
    // 階段3本ぶんの3mmより小さい余裕を上限に足す。費用で判定すると外れる。
    const { distances } = searchFrom(graph, source, {
      limitKm: actual + 0.000002,
    });

    expect(distances[end]).toBeCloseTo(actual, 9);
  });
});

describe("buildWalkGraphの坂", () => {
  it("坂エッジの両方向を坂にし、ほかのエッジを坂にしない", () => {
    const graph = buildWalkGraph(steepArtifact());
    const from = graph.indexOfId.get(1) as number;
    const to = graph.indexOfId.get(2) as number;
    const north = graph.indexOfId.get(3) as number;
    const edgeTo = (node: number, target: number) =>
      Array.from(
        { length: graph.offsets[node + 1] - graph.offsets[node] },
        (_, index) => graph.offsets[node] + index,
      ).find((edge) => graph.targets[edge] === target) as number;

    expect(graph.steep[edgeTo(from, to)]).toBe(1);
    expect(graph.steep[edgeTo(to, from)]).toBe(1);
    expect(graph.steep[edgeTo(to, north)]).toBe(0);
  });
});

describe("探索の坂判定", () => {
  it("坂を通る経路でsteepOnPathが1になる", () => {
    const graph = buildWalkGraph(steepArtifact());
    const source = graph.indexOfId.get(1) as number;
    const target = graph.indexOfId.get(2) as number;
    const { steepOnPath } = searchFrom(graph, source);

    expect(steepOnPath[target]).toBe(1);
  });

  it("坂を通らない経路でsteepOnPathが0になる", () => {
    const graph = buildWalkGraph(steepBranchArtifact());
    const source = graph.indexOfId.get(1) as number;
    const target = graph.indexOfId.get(5) as number;
    const { steepOnPath } = searchFrom(graph, source);

    expect(steepOnPath[target]).toBe(0);
  });

  it("坂の有無だけが違う同じ長さの経路でも、距離と経路を変えない", () => {
    const flat = buildWalkGraph(lineArtifact());
    const withSlope = buildWalkGraph(steepArtifact());
    const source = flat.indexOfId.get(1) as number;
    const target = flat.indexOfId.get(5) as number;

    const flatResult = searchFrom(flat, source, { trackPrevious: true });
    const slopeResult = searchFrom(withSlope, source, { trackPrevious: true });

    expect(slopeResult.distances[target]).toBeCloseTo(
      flatResult.distances[target],
      9,
    );
    expect(Array.from(slopeResult.previous as Int32Array)).toEqual(
      Array.from(flatResult.previous as Int32Array),
    );
    expect(slopeResult.steepOnPath[target]).toBe(1);
  });
});

describe("walkRouteの坂", () => {
  it("坂を通る経路はcontainsSteepSlopeが真になる", () => {
    const graph = buildWalkGraph(steepArtifact());
    const route = walkRoute(graph, at(0), at(0.01));

    expect((route as NonNullable<typeof route>).containsSteepSlope).toBe(true);
  });

  it("坂を通らない経路はcontainsSteepSlopeが偽になる", () => {
    const graph = buildWalkGraph(lineArtifact());
    const route = walkRoute(graph, at(0), at(0.03, 0.02));

    expect((route as NonNullable<typeof route>).containsSteepSlope).toBe(false);
  });

  it("接続区間だけが坂に近いときは偽になる", () => {
    const graph = buildWalkGraph(steepArtifact());
    // ノード3の東西3メートル。どちらも最寄りはノード3で、道の上を通らない。
    const from = {
      lat: at(0.02).lat,
      lng: at(0.02).lng - 0.003 / KM_PER_LNG_DEGREE,
    };
    const to = {
      lat: at(0.02).lat,
      lng: at(0.02).lng + 0.003 / KM_PER_LNG_DEGREE,
    };
    const route = walkRoute(graph, from, to);

    expect((route as NonNullable<typeof route>).containsSteepSlope).toBe(false);
  });

  it("坂に接する地点から出発しても、経路が坂を通らなければ偽になる", () => {
    const graph = buildWalkGraph(steepBranchArtifact());
    // ノード4は坂の枝（4-6）に接するが、北の経路（4-5）は坂を通らない。
    const route = walkRoute(graph, at(0.03), at(0.04));

    expect((route as NonNullable<typeof route>).containsSteepSlope).toBe(false);
  });

  it("両端が同じノードに接続するときは偽になる", () => {
    const graph = buildWalkGraph(steepArtifact());
    const route = walkRoute(graph, at(0), at(0.0005));

    expect((route as NonNullable<typeof route>).containsSteepSlope).toBe(false);
  });
});

describe("walkRouteの階段", () => {
  it("階段を通る経路はcontainsStepsが真になる", () => {
    const graph = buildWalkGraph(stepsOnlyArtifact());
    const route = walkRoute(graph, at(0), at(0.02));

    expect((route as NonNullable<typeof route>).containsSteps).toBe(true);
  });

  it("階段を通らない経路はcontainsStepsが偽になる", () => {
    const graph = buildWalkGraph(lineArtifact());
    const route = walkRoute(graph, at(0), at(0.03, 0.02));

    expect((route as NonNullable<typeof route>).containsSteps).toBe(false);
  });

  it("同じノードに接続する2地点は階段を通らない", () => {
    const graph = buildWalkGraph(stepsChainArtifact());
    // ノード3の東西3メートル。どちらも最寄りはノード3になる。
    const from = { lat: at(0.02).lat, lng: at(0.02).lng - 0.003 / KM_PER_LNG_DEGREE };
    const to = { lat: at(0.02).lat, lng: at(0.02).lng + 0.003 / KM_PER_LNG_DEGREE };
    const route = walkRoute(graph, from, to);

    expect((route as NonNullable<typeof route>).containsSteps).toBe(false);
  });

  it("階段に接する地点から出発しても、経路が階段を通らなければ偽になる", () => {
    const graph = buildWalkGraph(stepsArtifact());
    // ノード4は階段の枝（4-6）に接するが、北の経路（4-5）は階段を通らない。
    const route = walkRoute(graph, at(0.03), at(0.04));

    expect((route as NonNullable<typeof route>).containsSteps).toBe(false);
  });

  it("折れ線を求めなくても階段の有無を返す", () => {
    const graph = buildWalkGraph(stepsOnlyArtifact());
    const route = walkRoute(graph, at(0), at(0.02), { path: false });

    expect((route as NonNullable<typeof route>).path).toEqual([]);
    expect((route as NonNullable<typeof route>).containsSteps).toBe(true);
  });
});

describe("walkDistanceKm", () => {
  it("接続区間を距離に含める", () => {
    const graph = buildWalkGraph(lineArtifact());
    // ノード1の東へ約40メートル離れた点から、ノード1まで歩く分が加算される。
    const offset = 0.04 / KM_PER_LNG_DEGREE;
    const near = { lat: at(0).lat, lng: at(0).lng + offset };

    expect(walkDistanceKm(graph, near, at(0.02))).toBeGreaterThan(0.05);
    expect(walkDistanceKm(graph, near, at(0.02))).toBeLessThan(0.08);
  });

  it("ノードの上にある2地点はネットワーク上の距離だけになる", () => {
    const graph = buildWalkGraph(lineArtifact());

    expect(walkDistanceKm(graph, at(0), at(0.04))).toBeCloseTo(0.04, 3);
  });

  it("直線距離に√2を掛けた値と一致しない", () => {
    const graph = buildWalkGraph(lineArtifact());
    const straight = haversineKm(at(0), at(0.03, 0.02));

    expect(walkDistanceKm(graph, at(0), at(0.03, 0.02))).not.toBeCloseTo(
      straight * Math.SQRT2,
      3,
    );
  });
});

describe("loadWalkNetwork", () => {
  const text = serializeWalkNetwork(lineArtifact());

  it("artifactを読み込んで探索できる形にする", () => {
    const loaded = loadWalkNetwork("data/walk-network.json", () => text);

    expect(loaded.status).toBe("success");
    if (loaded.status === "success") {
      expect(loaded.network.latitude).toHaveLength(7);
    }
  });

  it("ファイルがないときは失敗を返す", () => {
    const loaded = loadWalkNetwork("data/walk-network.json", () => {
      throw Object.assign(new Error("ENOENT"), { code: "ENOENT" });
    });

    expect(loaded.status).toBe("error");
  });

  it("JSONとして壊れているときは失敗を返す", () => {
    const loaded = loadWalkNetwork("data/walk-network.json", () => "{");

    expect(loaded.status).toBe("error");
  });

  it("封筒がないartifactを拒否する", () => {
    const loaded = loadWalkNetwork("data/walk-network.json", () =>
      JSON.stringify({
        ...testWalkEnvelope(),
        nodes: [[1, 35695000, 139755000]],
        edges: [],
        steps: [],
        steep: [],
      }),
    );

    expect(loaded.status).toBe("success");

    const withoutEnvelope = loadWalkNetwork("data/walk-network.json", () =>
      JSON.stringify({
        nodes: [[1, 35695000, 139755000]],
        edges: [],
        steps: [],
        steep: [],
      }),
    );
    expect(withoutEnvelope.status).toBe("error");
  });

  it("版が正しくても封筒の項目が欠けていれば拒否する", () => {
    for (const key of ["generatedAt", "osmExtractAt", "inputsDigest"] as const) {
      const artifact: Record<string, unknown> = {
        ...testWalkEnvelope(),
        nodes: [[1, 35695000, 139755000]],
        edges: [],
        steps: [],
        steep: [],
      };
      delete artifact[key];

      const loaded = loadWalkNetwork("data/walk-network.json", () =>
        JSON.stringify(artifact),
      );

      expect(loaded.status).toBe("error");
      if (loaded.status === "error") {
        expect(loaded.error.message).toContain(key);
      }
    }
  });

  it("必須の配列がないときは失敗を返す", () => {
    const loaded = loadWalkNetwork("data/walk-network.json", () =>
      JSON.stringify(testWalkEnvelope()),
    );

    expect(loaded.status).toBe("error");
    if (loaded.status === "error") {
      expect(loaded.error.message).toContain("nodes");
    }
  });

  it("端点が欠けたエッジを拒否する", () => {
    const loaded = loadWalkNetwork("data/walk-network.json", () =>
      JSON.stringify({
        ...testWalkEnvelope(),
        nodes: [[1, 35695000, 139755000]],
        edges: [[1, 99]],
        steps: [],
      }),
    );

    expect(loaded.status).toBe("error");
  });
});

describe("getWalkNetwork", () => {
  afterEach(() => {
    resetWalkNetworkCache();
  });

  it("読み込めないときは例外を投げ、直線距離へ切り替えない", () => {
    expect(() =>
      getWalkNetwork("/definitely/not/here/walk-network.json"),
    ).toThrow("徒歩ネットワークを読み込めません");
  });
});
