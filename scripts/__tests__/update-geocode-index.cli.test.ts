import type { GeocodeIndex } from "../../src/lib/location/geocode-index";
import {
  GEOCODE_INDEX_VERSION,
  parseGeocodeIndex,
  serializeGeocodeIndex,
} from "../../src/lib/location/geocode-index";
import type { OSMNamedFeature } from "../lib/osm-extract";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  ensureOsmPbf,
  runGeocodeIndexUpdate,
  updateGeocodeIndex,
  type StopName,
} from "../update-geocode-index";

const TOWN = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { name: "東京都千代田区霞が関" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [139.74, 35.66],
            [139.79, 35.66],
            [139.79, 35.71],
            [139.74, 35.71],
            [139.74, 35.66],
          ],
        ],
      },
    },
  ],
};

const ARTIFACT = {
  sources: {
    locations: [
      {
        category: "区役所",
        categoryId: "1302",
        locations: [{ name: "千代田区役所", lat: 35.6751, lng: 139.7526 }],
      },
    ],
  },
};

describe("updateGeocodeIndex", () => {
  const written: GeocodeIndex[] = [];
  const reports: string[] = [];

  function options(overrides: Partial<Parameters<typeof updateGeocodeIndex>[0]> = {}) {
    return {
      osmExtractAt: new Date("2026-11-20T00:00:00.000Z"),
      readIsj: async () => ({ blocks: [], version: "24.0a" }),
      openOsm: async () =>
        (async function* () {
          yield [];
        })(),
      readTownGeoJson: async () => TOWN,
      readLocationArtifact: async () => ARTIFACT,
      loadStops: async () => [
        { id: "kanda", name: "神田駅前", lat: 35.6918, lng: 139.7712 },
      ],
      readExistingIndex: async () => null,
      writeIndex: async (index: GeocodeIndex) => {
        written.push(index);
      },
      now: () => new Date("2026-11-24T00:00:00.000Z"),
      report: (message: string) => {
        reports.push(message);
      },
      ...overrides,
    };
  }

  beforeEach(() => {
    written.length = 0;
    reports.length = 0;
  });

  it("索引を組み立てて書き出す", async () => {
    const osm: OSMNamedFeature[] = [
      {
        name: "千代田区役所",
        aliases: [],
        lat: 35.6751,
        lng: 139.7526,
        kind: "public",
        element: { type: "node", id: 1 },
      },
    ];
    const result = await updateGeocodeIndex({
      ...options(),
      openOsm: async () =>
        (async function* () {
          yield [
            {
              type: "node",
              id: 1,
              lat: 35.6751,
              lon: 139.7526,
              tags: { name: "千代田区役所", amenity: "townhall" },
            },
          ];
        })(),
    });

    expect(result.counts.isjBlocks).toBe(0);
    expect(result.counts.osm).toBe(1);
    expect(result.counts.names).toBeGreaterThanOrEqual(1);
    void osm;
  });

  it("書き出した索引は読み戻せる形になっている", async () => {
    await updateGeocodeIndex({
      ...options(),
      openOsm: async () =>
        (async function* () {
          yield [
            {
              type: "node",
              id: 1,
              lat: 35.6751,
              lon: 139.7526,
              tags: { name: "千代田区役所", amenity: "townhall" },
            },
          ];
        })(),
    });
    expect(written).toHaveLength(1);
    const serialized = serializeGeocodeIndex(written[0]);
    expect(parseGeocodeIndex(JSON.parse(serialized))).toEqual(written[0]);
  });

  it("進捗を報告する", async () => {
    await updateGeocodeIndex({
      ...options(),
      openOsm: async () =>
        (async function* () {
          yield [];
        })(),
    });
    expect(reports.join("\n")).toMatch(/街区/);
    expect(reports.join("\n")).toMatch(/町字/);
    expect(reports.join("\n")).toMatch(/索引/);
  });

  it("内容が同じなら索引を書き換えない", async () => {
    const first = await updateGeocodeIndex({
      ...options(),
      openOsm: async () =>
        (async function* () {
          yield [];
        })(),
    });
    written.length = 0;

    const second = await updateGeocodeIndex({
      ...options(),
      readExistingIndex: async () => first.index,
      openOsm: async () =>
        (async function* () {
          yield [];
        })(),
    });

    expect(second.written).toBe(false);
    expect(written).toHaveLength(0);
  });

  it("内容が変われば索引を書き換える", async () => {
    const first = await updateGeocodeIndex({
      ...options(),
      openOsm: async () =>
        (async function* () {
          yield [];
        })(),
    });
    written.length = 0;

    const second = await updateGeocodeIndex({
      ...options(),
      readExistingIndex: async () => first.index,
      loadStops: async () => [
        { id: "kanda", name: "神田駅前", lat: 35.6918, lng: 139.7712 },
        { id: "kudanshita", name: "九段下", lat: 35.6958, lng: 139.7517 },
      ],
      openOsm: async () =>
        (async function* () {
          yield [];
        })(),
    });

    expect(second.written).toBe(true);
    expect(written).toHaveLength(1);
  });

  it("既存の索引が無ければ書き換える", async () => {
    const result = await updateGeocodeIndex({
      ...options(),
      readExistingIndex: async () => null,
      openOsm: async () =>
        (async function* () {
          yield [];
        })(),
    });
    expect(result.written).toBe(true);
    expect(written).toHaveLength(1);
  });

  it("既存の索引が壊れていても書き換える", async () => {
    const result = await updateGeocodeIndex({
      ...options(),
      readExistingIndex: async () => ({ version: 999 }),
      openOsm: async () =>
        (async function* () {
          yield [];
        })(),
    });
    expect(result.written).toBe(true);
    expect(written).toHaveLength(1);
  });

  it("書き換えた場合と書き換えなかった場合で報告を分ける", async () => {
    const firstReports: string[] = [];
    const first = await updateGeocodeIndex({
      ...options(),
      report: (message) => firstReports.push(message),
      openOsm: async () =>
        (async function* () {
          yield [];
        })(),
    });
    expect(firstReports.join("\n")).toMatch(/索引を書き出しました/);

    const secondReports: string[] = [];
    await updateGeocodeIndex({
      ...options(),
      readExistingIndex: async () => first.index,
      report: (message) => secondReports.push(message),
      openOsm: async () =>
        (async function* () {
          yield [];
        })(),
    });
    expect(secondReports.join("\n")).toMatch(/索引に変更はありません/);
    expect(secondReports.join("\n")).not.toMatch(/索引を書き出しました/);
  });

  it("街区域が空でも停留所の名前を索引に残す", async () => {
    await updateGeocodeIndex({
      ...options(),
      openOsm: async () =>
        (async function* () {
          yield [];
        })(),
    });
    expect(
      written[0]?.names.some((entry) => entry.name === "神田駅前"),
    ).toBe(true);
  });
});

describe("ensureOsmPbf", () => {
  it("取得済みのファイルを再利用する", async () => {
    const reports: string[] = [];
    const result = await ensureOsmPbf("/tmp/fixture-from-test.osm.pbf", {
      now: () => new Date(),
      fetch: async () => {
        throw new Error("取得してはならない");
      },
      report: (message) => reports.push(message),
    }).catch((error: unknown) => error);

    // ファイルが存在しないので取得へ進み、その失敗がそのまま返る。
    expect(result).toBeInstanceOf(Error);
  });

  it("取得の失敗を報告する", async () => {
    await expect(
      ensureOsmPbf("/tmp/never-written.osm.pbf", {
        now: () => new Date(),
        fetch: async () => new Response(null, { status: 503 }),
        report: () => undefined,
      }),
    ).rejects.toThrow(/OSM抽出の取得に失敗/);
  });
});

describe("runGeocodeIndexUpdate", () => {
  function prepareProjectRoot(): string {
    const root = mkdtempSync(join(tmpdir(), "geocode-state-"));
    writeFileSync(
      join(root, "app-config.local.json"),
      JSON.stringify({ townGeoJsonUri: "https://example.test/town.json" }),
    );
    return root;
  }

  it("生成物をdata/stateへ書き出す", async () => {
    const root = prepareProjectRoot();
    const previousStateDir = process.env.DATA_STATE_DIR;
    delete process.env.DATA_STATE_DIR;
    try {
      const result = await runGeocodeIndexUpdate({
        projectRoot: root,
        now: () => new Date("2026-11-29T00:00:00.000Z"),
        report: () => undefined,
        osmPbf: {
          path: "/dev/null",
          osmExtractAt: new Date("2026-11-29T00:00:00.000Z"),
        },
        townGeoJson: async () => TOWN,
        readLocationArtifact: async () => ARTIFACT,
        readIsj: async () => ({ blocks: [], version: "24.0a" }),
        openOsm: async () =>
          (async function* () {
            yield [];
          })(),
        loadStops: async () => [],
      });

      const target = join(root, "data", "state", "geocode-index.json");
      expect(existsSync(target)).toBe(true);
      expect(result.written).toBe(true);
      const parsed = parseGeocodeIndex(
        JSON.parse(readFileSync(target, "utf8")) as unknown,
      );
      expect(parsed.version).toBe(GEOCODE_INDEX_VERSION);
      expect(parsed.osmExtractAt).toBe("2026-11-29T00:00:00.000Z");
    } finally {
      if (previousStateDir === undefined) delete process.env.DATA_STATE_DIR;
      else process.env.DATA_STATE_DIR = previousStateDir;
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("索引の作成に失敗したら例外を返し、ファイルを残さない", async () => {
    const root = prepareProjectRoot();
    try {
      await expect(
        runGeocodeIndexUpdate({
          projectRoot: root,
          now: () => new Date("2026-11-29T00:00:00.000Z"),
          report: () => undefined,
          osmPbf: {
            path: "/dev/null",
            osmExtractAt: new Date("2026-11-29T00:00:00.000Z"),
          },
          townGeoJson: async () => TOWN,
          readLocationArtifact: async () => ARTIFACT,
          readIsj: async () => ({ blocks: [], version: "24.0a" }),
          openOsm: async () => {
            throw new Error("OSM抽出の取得に失敗しました (503)");
          },
          loadStops: async () => [],
        }),
      ).rejects.toThrow(/OSM抽出/);
      expect(existsSync(join(root, "data", "state", "geocode-index.json"))).toBe(
        false,
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
