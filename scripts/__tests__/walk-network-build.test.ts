import {
  buildWalkNetworkArtifact,
  walkNetworkDigest,
  writeWalkNetworkIfChanged,
  WALK_NETWORK_SOURCE,
} from "../lib/walk-network-build";
import { WALK_NETWORK_VERSION } from "../../src/lib/transit/walk-network";

const ENVELOPE = {
  generatedAt: "2026-11-20T00:00:00.000Z",
  osmExtractAt: "2026-11-20T00:00:00.000Z",
  inputsDigest: "0123456789abcdef",
};

const CONTENTS = {
  nodes: [
    { id: 20, lat: 35.6951, lng: 139.7551 },
    { id: 10, lat: 35.695, lng: 139.755 },
    { id: 30, lat: 35.6952, lng: 139.7551 },
  ],
  edges: [
    { a: 20, b: 10 },
    { a: 20, b: 30 },
  ],
  steps: [{ a: 30, b: 20 }],
  steep: [{ a: 30, b: 20 }],
};

describe("buildWalkNetworkArtifact", () => {
  it("ノードをIDの昇順に並べ、座標を10^6倍した整数にする", () => {
    const artifact = buildWalkNetworkArtifact(CONTENTS, ENVELOPE);

    expect(artifact.version).toBe(WALK_NETWORK_VERSION);
    expect(artifact.nodes).toEqual([
      [10, 35695000, 139755000],
      [20, 35695100, 139755100],
      [30, 35695200, 139755100],
    ]);
    expect(artifact.edges).toEqual([
      [10, 20],
      [20, 30],
    ]);
  });

  it("階段をIDの昇順に並べる", () => {
    const artifact = buildWalkNetworkArtifact(CONTENTS, ENVELOPE);

    expect(artifact.steps).toEqual([[20, 30]]);
  });

  it("坂をIDの昇順に並べる", () => {
    const artifact = buildWalkNetworkArtifact(CONTENTS, ENVELOPE);

    expect(artifact.steep).toEqual([[20, 30]]);
  });

  it("エッジの両端を小さい順に直す", () => {
    const artifact = buildWalkNetworkArtifact({
      nodes: CONTENTS.nodes,
      edges: [{ a: 20, b: 10 }],
      steps: [],
      steep: [],
    }, ENVELOPE);

    expect(artifact.edges).toEqual([[10, 20]]);
  });

  it("同じ入力からは同じartifactになる", () => {
    const first = buildWalkNetworkArtifact(CONTENTS, ENVELOPE);
    const second = buildWalkNetworkArtifact({
      nodes: [...CONTENTS.nodes].reverse(),
      edges: [...CONTENTS.edges].reverse(),
      steps: [...CONTENTS.steps].reverse(),
      steep: [...CONTENTS.steep].reverse(),
    }, ENVELOPE);

    expect(walkNetworkDigest(second)).toBe(walkNetworkDigest(first));
  });

  it("封筒の値を写す", () => {
    const artifact = buildWalkNetworkArtifact(CONTENTS, ENVELOPE);

    expect(artifact.generatedAt).toBe(ENVELOPE.generatedAt);
    expect(artifact.osmExtractAt).toBe(ENVELOPE.osmExtractAt);
    expect(artifact.inputsDigest).toBe(ENVELOPE.inputsDigest);
  });

  it("封筒だけが違ってもdigestは変わらない", () => {
    const first = buildWalkNetworkArtifact(CONTENTS, ENVELOPE);
    const second = buildWalkNetworkArtifact(CONTENTS, {
      ...ENVELOPE,
      generatedAt: "2026-11-30T00:00:00.000Z",
    });

    expect(walkNetworkDigest(second)).toBe(walkNetworkDigest(first));
  });

  it("階段が変わるとdigestが変わる", () => {
    const first = buildWalkNetworkArtifact(CONTENTS, ENVELOPE);
    const second = buildWalkNetworkArtifact({ ...CONTENTS, steps: [] }, ENVELOPE);

    expect(walkNetworkDigest(second)).not.toBe(walkNetworkDigest(first));
  });

  it("坂が変わるとdigestが変わる", () => {
    const first = buildWalkNetworkArtifact(CONTENTS, ENVELOPE);
    const second = buildWalkNetworkArtifact({ ...CONTENTS, steep: [] }, ENVELOPE);

    expect(walkNetworkDigest(second)).not.toBe(walkNetworkDigest(first));
  });
});

describe("writeWalkNetworkIfChanged", () => {
  it("既存の内容が同じなら書き換えない", async () => {
    const reports: string[] = [];
    let written = false;

    const changed = await writeWalkNetworkIfChanged({
      artifact: buildWalkNetworkArtifact(CONTENTS, ENVELOPE),
      readExisting: async () => {
        const { serializeWalkNetwork } = await import(
          "../../src/lib/transit/walk-network"
        );
        return serializeWalkNetwork(buildWalkNetworkArtifact(CONTENTS, ENVELOPE));
      },
      write: async () => {
        written = true;
      },
      report: (message) => reports.push(message),
    });

    expect(changed).toBe(false);
    expect(written).toBe(false);
    expect(reports).toContain("徒歩ネットワークに変更はありません");
  });

  it("既存の内容が違えば書き換える", async () => {
    const reports: string[] = [];
    let written: string | null = null;

    const changed = await writeWalkNetworkIfChanged({
      artifact: buildWalkNetworkArtifact(CONTENTS, ENVELOPE),
      readExisting: async () => "{\"version\":1,\"nodes\":[],\"edges\":[]}\n",
      write: async (contents) => {
        written = contents;
      },
      report: (message) => reports.push(message),
    });

    expect(changed).toBe(true);
    expect(written).not.toBeNull();
    expect(reports).toContain("徒歩ネットワークを書き出しました");
  });

  it("既存のファイルがないときは書き換える", async () => {
    let written = false;

    const changed = await writeWalkNetworkIfChanged({
      artifact: buildWalkNetworkArtifact(CONTENTS, ENVELOPE),
      readExisting: async () => null,
      write: async () => {
        written = true;
      },
      report: () => undefined,
    });

    expect(changed).toBe(true);
    expect(written).toBe(true);
  });
});

describe("WALK_NETWORK_SOURCE", () => {
  it("OSMの出典とライセンスを持つ", () => {
    expect(WALK_NETWORK_SOURCE.license).toBe("ODbL-1.0");
    expect(WALK_NETWORK_SOURCE.extractUri).toContain("JP-13-latest.osm.pbf");
  });
});
