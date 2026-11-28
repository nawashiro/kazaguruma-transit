import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  readBoundaryFromGeocodeIndex,
  runWalkNetworkUpdate,
  updateWalkNetwork,
} from "../update-walk-network";
import { parseWalkNetwork } from "../../src/lib/transit/walk-network";

const ENVELOPE = {
  osmExtractAt: new Date("2026-11-20T00:00:00.000Z"),
  inputsDigest: "0123456789abcdef",
};

const ARTIFACT = {
  sources: {
    locations: [
      {
        categoryId: "1302",
        locations: [{ id: "urn:uuid:1", name: "千代田区役所", lat: 35.6751, lng: 139.7526 }],
      },
    ],
  },
};

const TOWN_GEOJSON = {
  boundary: [
    {
      name: "東京都千代田区試験町",
      polygons: [
        [
          [
            [139.75, 35.69],
            [139.76, 35.69],
            [139.76, 35.7],
            [139.75, 35.7],
            [139.75, 35.69],
          ],
        ],
      ],
    },
  ],
};

const OSM_ITEMS = [
  { type: "node", id: 1, lat: 35.695, lon: 139.755 },
  { type: "node", id: 2, lat: 35.6952, lon: 139.755 },
  { type: "node", id: 3, lat: 35.6954, lon: 139.755 },
  { type: "way", id: 10, refs: [1, 2, 3], tags: { highway: "footway" } },
];

function stream(items: unknown[]) {
  return (async function* () {
    yield items;
  })();
}

describe("updateWalkNetwork", () => {
  const reports: string[] = [];

  beforeEach(() => {
    reports.length = 0;
  });

  it("OSM抽出から徒歩ネットワークを組み立てて書き出す", async () => {
    let written: string | null = null;
    const result = await updateWalkNetwork({
      ...ENVELOPE,
      openOsm: async () => stream(OSM_ITEMS),
      readBoundary: async () => TOWN_GEOJSON.boundary,
      loadStops: async () => [
        { id: "test", name: "試験停留所", lat: 35.695, lng: 139.755 },
      ],
      readExisting: async () => null,
      write: async (contents) => {
        written = contents;
      },
      report: (message) => reports.push(message),
    });

    expect(result.written).toBe(true);
    expect(result.counts.nodes).toBe(3);
    expect(result.counts.edges).toBe(2);
    const parsed = JSON.parse(written as unknown as string) as {
      nodes: number[][];
      edges: number[][];
    };
    expect(parsed.nodes).toHaveLength(3);
    expect(parsed.edges).toHaveLength(2);
    expect(reports).toContain("徒歩ネットワークを書き出しました");
  });

  it("内容が同じなら書き換えない", async () => {
    let first: string | null = null;
    await updateWalkNetwork({
      ...ENVELOPE,
      openOsm: async () => stream(OSM_ITEMS),
      readBoundary: async () => TOWN_GEOJSON.boundary,
      loadStops: async () => [],
      readExisting: async () => null,
      write: async (contents) => {
        first = contents;
      },
      report: (message) => reports.push(message),
    });
    expect(first).not.toBeNull();

    let secondWritten = false;
    const result = await updateWalkNetwork({
      ...ENVELOPE,
      openOsm: async () => stream(OSM_ITEMS),
      readBoundary: async () => TOWN_GEOJSON.boundary,
      loadStops: async () => [],
      readExisting: async () => first,
      write: async () => {
        secondWritten = true;
      },
      report: (message) => reports.push(message),
    });

    expect(result.written).toBe(false);
    expect(secondWritten).toBe(false);
    expect(reports).toContain("徒歩ネットワークに変更はありません");
  });
});

describe("readBoundaryFromGeocodeIndex", () => {
  it("地点索引のboundaryを読む", async () => {
    const { writeFile, mkdtemp } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const directory = await mkdtemp(path.join(tmpdir(), "walk-boundary-"));
    const target = path.join(directory, "index.json");
    await writeFile(target, JSON.stringify(TOWN_GEOJSON));

    const boundary = await readBoundaryFromGeocodeIndex(target);

    expect(boundary).toHaveLength(1);
    expect(boundary[0].name).toBe("東京都千代田区試験町");
  });

  it("boundaryがない索引を拒否する", async () => {
    const { writeFile, mkdtemp } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const directory = await mkdtemp(path.join(tmpdir(), "walk-boundary-"));
    const target = path.join(directory, "index.json");
    await writeFile(target, JSON.stringify({ version: 1 }));

    await expect(readBoundaryFromGeocodeIndex(target)).rejects.toThrow(
      "地点索引に boundary がありません",
    );
  });
});

describe("runWalkNetworkUpdate", () => {
  function prepareProjectRoot(): string {
    const root = mkdtempSync(join(tmpdir(), "walk-state-"));
    writeFileSync(
      join(root, "app-config.local.json"),
      JSON.stringify({ townGeoJsonUri: "https://example.test/town.json" }),
    );
    return root;
  }

  it("生成物をdata/stateへ書き出す", async () => {
    const root = prepareProjectRoot();
    try {
      const result = await runWalkNetworkUpdate({
        projectRoot: root,
        env: {},
        now: () => new Date("2026-11-29T00:00:00.000Z"),
        report: () => undefined,
        osmPbf: { path: "/dev/null", osmExtractAt: ENVELOPE.osmExtractAt },
        readBoundary: async () => TOWN_GEOJSON.boundary,
        loadStops: async () => [],
        readLocationArtifact: async () => ARTIFACT,
        openOsm: async () => stream(OSM_ITEMS),
        readExisting: async () => null,
      });

      const target = join(root, "data", "state", "walk-network.json");
      expect(existsSync(target)).toBe(true);
      expect(result.written).toBe(true);
      const parsed = parseWalkNetwork(
        JSON.parse(readFileSync(target, "utf8")) as unknown,
      );
      expect(parsed.version).toBe(3);
      expect(parsed.osmExtractAt).toBe("2026-11-20T00:00:00.000Z");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("取得に失敗したら書き出さない", async () => {
    const root = prepareProjectRoot();
    try {
      let written: string | null = null;
      await expect(
        runWalkNetworkUpdate({
          projectRoot: root,
          env: {},
          now: () => new Date("2026-11-29T00:00:00.000Z"),
          report: () => undefined,
          osmPbf: { path: "/dev/null", osmExtractAt: ENVELOPE.osmExtractAt },
          readBoundary: async () => TOWN_GEOJSON.boundary,
          loadStops: async () => [],
          readLocationArtifact: async () => ARTIFACT,
          openOsm: async () => {
            throw new Error("OSM抽出の取得に失敗しました (503)");
          },
          write: async (contents: string) => {
            written = contents;
          },
        }),
      ).rejects.toThrow(/OSM抽出/);
      expect(written).toBeNull();
      expect(existsSync(join(root, "data", "state", "walk-network.json"))).toBe(
        false,
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
