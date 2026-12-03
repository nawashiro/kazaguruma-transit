/** @jest-environment node */

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { prepareData } from "../prepare-data";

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

const OSM_ITEMS = [
  { type: "node", id: 1, lat: 35.675, lon: 139.752 },
  { type: "node", id: 2, lat: 35.6752, lon: 139.752 },
  { type: "way", id: 10, refs: [1, 2], tags: { highway: "footway" } },
];

const ARTIFACT = {
  sources: {
    locations: [
      {
        categoryId: "1302",
        locations: [
          { id: "urn:uuid:1", name: "千代田区役所", lat: 35.675, lng: 139.752 },
        ],
      },
    ],
  },
};

const NOW = "2026-11-29T00:00:00.000Z";

function prepareProjectRoot(): string {
  const root = mkdtempSync(join(tmpdir(), "prepare-data-"));
  mkdirSync(join(root, "public", "generated"), { recursive: true });
  writeFileSync(
    join(root, "app-config.local.json"),
    JSON.stringify({ townGeoJsonUri: "https://example.test/town.json" }),
  );
  writeFileSync(
    join(root, "public", "generated", "location-data.json"),
    JSON.stringify(ARTIFACT),
  );
  return root;
}

/** 標高タイルを読まずに済ませる偽のDEM。勾配は付けない。 */
function flatDem() {
  return {
    fetchedTiles: 0,
    elevationAt: async () => 10,
  };
}

function options(root: string, overrides: Record<string, unknown> = {}) {
  const events: string[] = [];
  return {
    events,
    value: {
      projectRoot: root,
      env: {},
      force: false,
      now: () => new Date(NOW),
      report: (message: string) => events.push(message),
      osmPbf: { path: "/dev/null", osmExtractAt: new Date(NOW) },
      dem: flatDem(),
      readIsj: async () => ({ blocks: [], version: "24.0a" }),
      townGeoJson: async () => TOWN,
      openOsm: async () =>
        (async function* () {
          yield OSM_ITEMS;
        })(),
      loadStops: async () => [
        { id: "kanda", name: "神田駅前", lat: 35.6918, lng: 139.7712 },
      ],
      ...overrides,
    },
  };
}

describe("prepareData", () => {
  it("生成物が無ければ索引と徒歩ネットワークを作る", async () => {
    const root = prepareProjectRoot();
    try {
      const { value, events } = options(root);

      const result = await prepareData(value);

      expect(result.geocodeIndex).toBe("generated");
      expect(result.walkNetwork).toBe("generated");
      expect(events.join("\n")).toMatch(/索引/);
      expect(events.join("\n")).toMatch(/徒歩ネットワーク/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("条件を満たす生成物は作り直さない", async () => {
    const root = prepareProjectRoot();
    try {
      await prepareData(options(root).value);

      const second = options(root);
      const result = await prepareData(second.value);

      expect(result.geocodeIndex).toBe("reused");
      expect(result.walkNetwork).toBe("reused");
      expect(second.events.join("\n")).toMatch(/使い回/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("索引だけが古いときは索引だけを作り直す", async () => {
    const root = prepareProjectRoot();
    try {
      await prepareData(options(root).value);
      const index = JSON.parse(
        readFileSync(join(root, "data", "state", "geocode-index.json"), "utf8"),
      ) as { generatedAt: string };
      index.generatedAt = "2026-01-01T00:00:00.000Z";
      writeFileSync(
        join(root, "data", "state", "geocode-index.json"),
        JSON.stringify(index),
      );

      const result = await prepareData(options(root).value);

      expect(result.geocodeIndex).toBe("generated");
      expect(result.walkNetwork).toBe("reused");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("停留所が変われば両方を作り直す", async () => {
    const root = prepareProjectRoot();
    try {
      await prepareData(options(root).value);

      const result = await prepareData(
        options(root, {
          loadStops: async () => [
            { id: "kanda", name: "神田駅前", lat: 35.6918, lng: 139.7712 },
            { id: "kudanshita", name: "九段下", lat: 35.6958, lng: 139.7517 },
          ],
        }).value,
      );

      expect(result.geocodeIndex).toBe("generated");
      expect(result.walkNetwork).toBe("generated");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("索引の生成に失敗したら徒歩ネットワークへ進まない", async () => {
    const root = prepareProjectRoot();
    try {
      const { value, events } = options(root, {
        openOsm: async () => {
          throw new Error("OSM抽出の取得に失敗しました (503)");
        },
      });

      await expect(prepareData(value)).rejects.toThrow(/OSM抽出/);
      expect(events.join("\n")).not.toMatch(/歩行ネットワークを組み立て/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("--forceで両方を作り直す", async () => {
    const root = prepareProjectRoot();
    try {
      await prepareData(options(root).value);

      const result = await prepareData(options(root, { force: true }).value);

      expect(result.geocodeIndex).toBe("generated");
      expect(result.walkNetwork).toBe("generated");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
