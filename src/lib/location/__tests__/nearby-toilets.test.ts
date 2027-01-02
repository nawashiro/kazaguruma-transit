jest.mock("server-only", () => ({}), { virtual: true });

import {
  buildToiletIndex,
  findNearbyToilets,
  getToiletIndex,
  NEARBY_TOILET_MAX_WALK_METERS,
  resetNearbyToiletCache,
  resolveNearbyToilets,
  type NearbyToilet,
} from "../nearby-toilets";
import { isWheelchairAccessibleToilet } from "../toilet-accessibility";
import {
  TOILET_ARTIFACT_VERSION,
  type ToiletArtifact,
  type ToiletEntry,
  type ToiletWheelchair,
} from "../toilet-artifact";
import {
  buildWalkGraph,
  type WalkGraph,
  type WalkNetworkArtifact,
} from "@/lib/transit/walk-network";
import { testWalkEnvelope } from "@/lib/transit/test-support/walk-network-envelope";

const CENTER = { lat: 35.69, lng: 139.75 };
const KM_PER_LAT_DEGREE = 111.195;
const KM_PER_LNG_DEGREE = 111.195 * Math.cos((CENTER.lat * Math.PI) / 180);

function point(northKm: number, eastKm = 0): { lat: number; lng: number } {
  return {
    lat: Math.round((CENTER.lat + northKm / KM_PER_LAT_DEGREE) * 1e6) / 1e6,
    lng: Math.round((CENTER.lng + eastKm / KM_PER_LNG_DEGREE) * 1e6) / 1e6,
  };
}

function toMicro(lat: number, lng: number): [number, number] {
  return [Math.round(lat * 1e6), Math.round(lng * 1e6)];
}

function makeGraph(
  points: Array<[number, number, number?]>,
  edges: Array<[number, number]>,
  steps: Array<[number, number]> = [],
  steep: Array<[number, number]> = [],
): WalkGraph {
  const artifact: WalkNetworkArtifact = {
    ...testWalkEnvelope(),
    nodes: points.map(([id, north, east = 0]) => {
      const position = point(north, east);
      return [id, ...toMicro(position.lat, position.lng)];
    }),
    edges,
    steps,
    steep,
  };
  return buildWalkGraph(artifact);
}

function toilet(
  id: number,
  position: { lat: number; lng: number },
  wheelchair: ToiletWheelchair = "yes",
  overrides: Partial<ToiletEntry> = {},
): ToiletEntry {
  return {
    element: { type: "node", id },
    lat: position.lat,
    lng: position.lng,
    name: null,
    wheelchair,
    accessCustomers: false,
    fee: false,
    hostKind: "standalone",
    ...overrides,
  };
}

function artifact(entries: ToiletEntry[], generatedAt = "2026-12-01T00:00:00.000Z"): ToiletArtifact {
  return {
    version: TOILET_ARTIFACT_VERSION,
    generatedAt,
    osmExtractAt: "2026-11-30T00:00:00.000Z",
    inputsDigest: "abc",
    toilets: entries,
  };
}

function ids(toilets: NearbyToilet[]): number[] {
  return toilets.map((entry) => entry.element.id);
}

beforeEach(() => {
  resetNearbyToiletCache();
});

describe("トイレの車いす判定", () => {
  it.each<[ToiletWheelchair, boolean]>([
    ["yes", true],
    ["limited", true],
    ["no", false],
    [null, false],
  ])("%sを%sとして扱う", (state, expected) => {
    expect(isWheelchairAccessibleToilet(state)).toBe(expected);
  });
});

describe("徒歩圏内の判定", () => {
  it("道のりが300mちょうどのトイレを含む", () => {
    const graph = makeGraph([[1, 0], [2, 0.3]], [[1, 2]]);
    const index = buildToiletIndex(graph, artifact([toilet(10, point(0.3), "no")]));

    const result = findNearbyToilets(index, point(0));

    expect(result).toHaveLength(1);
    expect(ids(result)).toEqual([10]);
    expect(result[0].distanceMeters).toBe(NEARBY_TOILET_MAX_WALK_METERS);
  });

  it("道のりが301mのトイレを含まない", () => {
    const graph = makeGraph([[1, 0], [2, 0.301]], [[1, 2]]);
    const index = buildToiletIndex(graph, artifact([toilet(10, point(0.301), "no")]));

    expect(findNearbyToilets(index, point(0))).toEqual([]);
  });

  it("直線距離が近くても徒歩距離が遠いトイレを選ばない", () => {
    const graph = makeGraph(
      [
        [1, 0, 0],
        [2, 0, 0.25],
        [3, 0.25, 0.25],
        [4, 0.25, 0],
      ],
      [
        [1, 2],
        [2, 3],
        [3, 4],
      ],
    );
    const index = buildToiletIndex(
      graph,
      artifact([
        toilet(10, point(0.25, 0), "no"),
        toilet(20, point(0, 0.25), "no"),
      ]),
    );

    expect(ids(findNearbyToilets(index, point(0)))).toEqual([20]);
  });

  it("トイレが道から離れているときは接続区間を距離に含める", () => {
    const graph = makeGraph([[1, 0], [2, 0.25]], [[1, 2]]);
    const index = buildToiletIndex(
      graph,
      artifact([toilet(10, point(0.25, 0.06), "no")]),
    );

    expect(findNearbyToilets(index, point(0))).toEqual([]);
  });

  it("同じノードに接続する地点とトイレは直線距離で測る", () => {
    const graph = makeGraph([[1, 0]], []);
    const index = buildToiletIndex(
      graph,
      artifact([toilet(10, point(0, 0.055), "no")]),
    );

    const result = findNearbyToilets(index, point(0, 0.05));

    expect(result).toHaveLength(1);
    expect(result[0].distanceMeters).toBe(5);
  });
});

describe("車いす対応トイレの選択", () => {
  it("階段を通る対応トイレより、遠くても階段を通らない対応トイレを選ぶ", () => {
    const graph = makeGraph(
      [[1, 0], [2, 0.1], [3, 0.25]],
      [
        [1, 2],
        [1, 3],
      ],
      [[1, 2]],
    );
    const index = buildToiletIndex(
      graph,
      artifact([toilet(10, point(0.1), "yes"), toilet(20, point(0.25), "yes")]),
    );

    const result = findNearbyToilets(index, point(0));

    expect(ids(result)).toEqual([10, 20]);
    expect(result[0]).toMatchObject({ hasSteps: true });
    expect(result[1]).toMatchObject({ hasSteps: false });
  });

  it("階段を通らない対応トイレが無ければ、最寄りの対応トイレを階段警告付きで選ぶ", () => {
    const graph = makeGraph([[1, 0], [2, 0.1]], [[1, 2]], [[1, 2]]);
    const index = buildToiletIndex(
      graph,
      artifact([toilet(10, point(0.1), "yes")]),
    );

    const result = findNearbyToilets(index, point(0));

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ element: { id: 10 }, hasSteps: true });
  });

  it("limitedを車いす対応として選ぶ", () => {
    const graph = makeGraph([[1, 0], [2, 0.1]], [[1, 2]]);
    const index = buildToiletIndex(
      graph,
      artifact([toilet(10, point(0.1), "limited")]),
    );

    const result = findNearbyToilets(index, point(0));

    expect(result).toHaveLength(1);
    expect(result[0].wheelchair).toBe("limited");
  });

  it("情報なしのトイレを車いす対応に選ばない", () => {
    const graph = makeGraph(
      [[1, 0], [2, 0.05], [3, 0.2]],
      [
        [1, 2],
        [1, 3],
      ],
    );
    const index = buildToiletIndex(
      graph,
      artifact([toilet(10, point(0.05), null), toilet(20, point(0.2), "yes")]),
    );

    const result = findNearbyToilets(index, point(0));

    expect(ids(result)).toEqual([10, 20]);
  });

  it("最寄りトイレと最寄り車いす対応トイレが同じなら1件にする", () => {
    const graph = makeGraph([[1, 0], [2, 0.1]], [[1, 2]]);
    const index = buildToiletIndex(
      graph,
      artifact([toilet(10, point(0.1), "yes")]),
    );

    expect(findNearbyToilets(index, point(0))).toHaveLength(1);
  });

  it("坂だけを理由に選択を変えない", () => {
    const graph = makeGraph(
      [[1, 0], [2, 0.1], [3, 0.25]],
      [
        [1, 2],
        [1, 3],
      ],
      [],
      [[1, 2]],
    );
    const index = buildToiletIndex(
      graph,
      artifact([toilet(10, point(0.1), "yes"), toilet(20, point(0.25), "yes")]),
    );

    const result = findNearbyToilets(index, point(0));

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      element: { id: 10 },
      hasSteepSlope: true,
    });
  });

  it("トイレの名前を結果に持たせる", () => {
    const graph = makeGraph([[1, 0], [2, 0.1]], [[1, 2]]);
    const index = buildToiletIndex(
      graph,
      artifact([toilet(10, point(0.1), "yes", { name: "公衆トイレA" })]),
    );

    const [result] = findNearbyToilets(index, point(0));

    expect(result).toMatchObject({ name: "公衆トイレA" });
  });

  it("名前が無いトイレは名前をnullで持つ", () => {
    const graph = makeGraph([[1, 0], [2, 0.1]], [[1, 2]]);
    const index = buildToiletIndex(
      graph,
      artifact([toilet(10, point(0.1), "yes")]),
    );

    const [result] = findNearbyToilets(index, point(0));

    expect(result).toMatchObject({ name: null });
  });

  it("利用条件と料金を結果に持たせる", () => {
    const graph = makeGraph([[1, 0], [2, 0.1]], [[1, 2]]);
    const index = buildToiletIndex(
      graph,
      artifact([
        toilet(10, point(0.1), "yes", { accessCustomers: true, fee: true }),
      ]),
    );

    const [result] = findNearbyToilets(index, point(0));

    expect(result).toMatchObject({ accessCustomers: true, fee: true });
  });
});

describe("対象施設の絞り込みと同一施設", () => {
  it("対象外の施設のトイレを候補にせず、次に近い対象施設のトイレを選ぶ", () => {
    const graph = makeGraph(
      [[1, 0], [2, 0.1], [3, 0.2]],
      [[1, 2], [2, 3]],
    );
    const index = buildToiletIndex(
      graph,
      artifact([
        toilet(10, point(0.1), "no", { hostKind: "other" }),
        toilet(20, point(0.2), "no", { hostKind: "public" }),
      ]),
    );

    expect(ids(findNearbyToilets(index, point(0)))).toEqual([20]);
  });

  it("車いす対応トイレの選択でも対象外の施設を候補にしない", () => {
    const graph = makeGraph(
      [[1, 0], [2, 0.1], [3, 0.2]],
      [[1, 2], [2, 3]],
    );
    const index = buildToiletIndex(
      graph,
      artifact([
        toilet(10, point(0.1), "yes", { hostKind: "other" }),
        toilet(20, point(0.2), "yes", { hostKind: "public" }),
      ]),
    );

    expect(ids(findNearbyToilets(index, point(0)))).toEqual([20]);
  });

  it("地点と同じ施設の対象外トイレを最寄りの対象施設に加える", () => {
    const graph = makeGraph(
      [[1, 0], [2, 0.1], [3, 0.2]],
      [[1, 2], [2, 3]],
    );
    const index = buildToiletIndex(
      graph,
      artifact([
        toilet(10, point(0.1), "no", { hostKind: "other" }),
        toilet(20, point(0.2), "no", { hostKind: "public" }),
      ]),
    );
    const place = { type: "node" as const, id: 10 };

    expect(ids(findNearbyToilets(index, point(0)))).toEqual([20]);
    expect(ids(findNearbyToilets(index, point(0), place))).toEqual([20, 10]);
  });

  it("同一施設のトイレが300mを超えても、徒歩距離を付けて含める", () => {
    const graph = makeGraph(
      [[1, 0], [2, 0.1], [3, 0.2], [4, 0.3], [5, 0.4]],
      [[1, 2], [2, 3], [3, 4], [4, 5]],
    );
    const index = buildToiletIndex(
      graph,
      artifact([
        toilet(10, point(0.4), "no", { hostKind: "other" }),
        toilet(20, point(0.1), "no", { hostKind: "public" }),
      ]),
    );

    const result = findNearbyToilets(index, point(0), {
      type: "node",
      id: 10,
    });

    expect(ids(result)).toEqual([20, 10]);
    expect(result[1].distanceMeters).toBe(400);
  });

  it("同じ施設のトイレが既に選ばれていれば重複させない", () => {
    const graph = makeGraph([[1, 0], [2, 0.1]], [[1, 2]]);
    const index = buildToiletIndex(
      graph,
      artifact([toilet(20, point(0.1), "yes", { hostKind: "public" })]),
    );

    const result = findNearbyToilets(index, point(0), {
      type: "node",
      id: 20,
    });

    expect(ids(result)).toEqual([20]);
  });

  it("OSM要素の無い地点では対象外の施設を例外にしない", () => {
    const graph = makeGraph([[1, 0], [2, 0.1]], [[1, 2]]);
    const index = buildToiletIndex(
      graph,
      artifact([toilet(10, point(0.1), "yes", { hostKind: "other" })]),
    );

    expect(findNearbyToilets(index, point(0))).toEqual([]);
  });
});

describe("近隣トイレのキャッシュと失敗", () => {
  it("同じ徒歩ネットワークとトイレ情報では距離場を使い回す", () => {
    const graph = makeGraph([[1, 0], [2, 0.1]], [[1, 2]]);
    const first = artifact([toilet(10, point(0.1))], "2026-12-01T00:00:00.000Z");
    const second = artifact([toilet(20, point(0.1))], "2026-12-02T00:00:00.000Z");

    const firstIndex = getToiletIndex(graph, first);
    expect(getToiletIndex(graph, first)).toBe(firstIndex);
    expect(getToiletIndex(graph, second)).not.toBe(firstIndex);
  });

  it("トイレ情報を読み込めないときは空を返す", async () => {
    const result = await resolveNearbyToilets(point(0), {
      loadArtifact: async () => null,
      getGraph: () => {
        throw new Error("徒歩ネットワークなし");
      },
    });

    expect(result).toEqual([]);
  });

  it("徒歩ネットワークを読めないときは空を返す", async () => {
    const result = await resolveNearbyToilets(point(0), {
      loadArtifact: async () => artifact([toilet(10, point(0.1))]),
      getGraph: () => {
        throw new Error("徒歩ネットワークなし");
      },
    });

    expect(result).toEqual([]);
  });

  it("生成物と徒歩ネットワークがあれば選択結果を返す", async () => {
    const graph = makeGraph([[1, 0], [2, 0.1]], [[1, 2]]);
    const result = await resolveNearbyToilets(point(0), {
      loadArtifact: async () => artifact([toilet(10, point(0.1))]),
      getGraph: () => graph,
    });

    expect(ids(result)).toEqual([10]);
  });

  it("地点のOSM要素を渡すと同じ施設のトイレを追加する", async () => {
    const graph = makeGraph(
      [[1, 0], [2, 0.1], [3, 0.2]],
      [[1, 2], [2, 3]],
    );
    const result = await resolveNearbyToilets(
      point(0),
      {
        loadArtifact: async () =>
          artifact([
            toilet(10, point(0.1), "no", { hostKind: "other" }),
            toilet(20, point(0.2), "no", { hostKind: "public" }),
          ]),
        getGraph: () => graph,
        placeElement: { type: "node", id: 10 },
      },
    );

    expect(ids(result)).toEqual([20, 10]);
  });
});
