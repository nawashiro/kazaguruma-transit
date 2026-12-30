/** @jest-environment node */

import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";

import { prepareData } from "../prepare-data";
import { TOILET_ARTIFACT_VERSION } from "../../src/lib/location/toilet-artifact";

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
  {
    type: "node",
    id: 3,
    lat: 35.6751,
    lon: 139.7521,
    tags: { amenity: "toilets", wheelchair: "yes" },
  },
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

function readArtifactEnvelope(root: string, fileName: string): { osmExtractAt: string } {
  return JSON.parse(
    readFileSync(join(root, "data", "state", fileName), "utf8"),
  ) as { osmExtractAt: string };
}

function setOsmExtractAt(root: string, fileName: string, osmExtractAt: string): void {
  const path = join(root, "data", "state", fileName);
  const artifact = JSON.parse(readFileSync(path, "utf8")) as { osmExtractAt: string };
  artifact.osmExtractAt = osmExtractAt;
  writeFileSync(path, JSON.stringify(artifact));
}

function streamedResponse(bytes: Uint8Array): Response {
  const body = Readable.toWeb(Readable.from([Buffer.from(bytes)]));
  return { ok: true, status: 200, body } as unknown as Response;
}

function failedResponse(status: number): Response {
  return { ok: false, status, body: null } as unknown as Response;
}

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
  it("生成物が無ければ索引と徒歩ネットワークとトイレ情報を作る", async () => {
    const root = prepareProjectRoot();
    try {
      const { value, events } = options(root);

      const result = await prepareData(value);

      expect(result.geocodeIndex).toBe("generated");
      expect(result.walkNetwork).toBe("generated");
      expect(result.toilets).toBe("generated");
      expect(events.join("\n")).toMatch(/索引/);
      expect(events.join("\n")).toMatch(/徒歩ネットワーク/);
      expect(events.join("\n")).toMatch(/トイレ/);
      expect(existsSync(join(root, "data", "state", "toilets.json"))).toBe(true);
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
      expect(result.toilets).toBe("reused");
      expect(second.events.join("\n")).toMatch(/使い回/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("索引だけが現在の抽出と一致しないときは索引だけを作り直す", async () => {
    const root = prepareProjectRoot();
    try {
      await prepareData(options(root).value);
      setOsmExtractAt(root, "geocode-index.json", "2026-01-01T00:00:00.000Z");

      const result = await prepareData(options(root).value);

      expect(result.geocodeIndex).toBe("generated");
      expect(result.walkNetwork).toBe("reused");
      expect(result.toilets).toBe("reused");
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
      expect(result.toilets).toBe("generated");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("トイレ情報だけが現在の抽出と一致しないときはトイレ情報だけを作り直す", async () => {
    const root = prepareProjectRoot();
    try {
      await prepareData(options(root).value);
      setOsmExtractAt(root, "toilets.json", "2026-01-01T00:00:00.000Z");

      const result = await prepareData(options(root).value);

      expect(result.geocodeIndex).toBe("reused");
      expect(result.walkNetwork).toBe("reused");
      expect(result.toilets).toBe("generated");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("徒歩ネットワークだけが現在の抽出と一致しないときは徒歩ネットワークだけを作り直す", async () => {
    const root = prepareProjectRoot();
    try {
      await prepareData(options(root).value);
      setOsmExtractAt(root, "walk-network.json", "2026-01-01T00:00:00.000Z");

      const result = await prepareData(options(root).value);

      expect(result.geocodeIndex).toBe("reused");
      expect(result.walkNetwork).toBe("generated");
      expect(result.toilets).toBe("reused");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("生成物の生成から30日を超えても現在の抽出と一致すれば作り直さない", async () => {
    const root = prepareProjectRoot();
    try {
      await prepareData(options(root).value);
      const path = join(root, "data", "state", "toilets.json");
      const artifact = JSON.parse(readFileSync(path, "utf8")) as { generatedAt: string };
      artifact.generatedAt = "2026-01-01T00:00:00.000Z";
      writeFileSync(path, JSON.stringify(artifact));

      const result = await prepareData(options(root).value);

      expect(result.toilets).toBe("reused");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("トイレ情報の版が違うときは作り直す", async () => {
    const root = prepareProjectRoot();
    try {
      await prepareData(options(root).value);
      const path = join(root, "data", "state", "toilets.json");
      const artifact = JSON.parse(readFileSync(path, "utf8")) as { version: number };
      artifact.version += 1;
      writeFileSync(path, JSON.stringify(artifact));

      const result = await prepareData(options(root).value);

      expect(result.toilets).toBe("generated");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("旧版のトイレ情報は再利用せず、現在の版で作り直す", async () => {
    const root = prepareProjectRoot();
    try {
      await prepareData(options(root).value);
      const path = join(root, "data", "state", "toilets.json");
      const artifact = JSON.parse(readFileSync(path, "utf8")) as { version: number };
      artifact.version = 1;
      writeFileSync(path, JSON.stringify(artifact));

      const result = await prepareData(options(root).value);
      const rebuilt = JSON.parse(readFileSync(path, "utf8")) as { version: number };

      expect(result.toilets).toBe("generated");
      expect(rebuilt.version).toBe(TOILET_ARTIFACT_VERSION);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("トイレ情報が壊れているときは作り直す", async () => {
    const root = prepareProjectRoot();
    try {
      await prepareData(options(root).value);
      writeFileSync(join(root, "data", "state", "toilets.json"), "{");

      const result = await prepareData(options(root).value);

      expect(result.toilets).toBe("generated");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("取得から30日ちょうどはOSM抽出を取得し直さない", async () => {
    const root = prepareProjectRoot();
    try {
      const cache = join(root, "data", "state", "cache");
      mkdirSync(cache, { recursive: true });
      const pbfPath = join(cache, "JP-13-latest.osm.pbf");
      writeFileSync(pbfPath, "old");
      const fetchedAt = new Date(
        Date.parse(NOW) - 30 * 24 * 60 * 60 * 1000,
      );
      utimesSync(pbfPath, fetchedAt, fetchedAt);
      await prepareData(
        options(root, {
          osmPbf: { path: pbfPath, osmExtractAt: fetchedAt },
        }).value,
      );
      const fetchOsm = jest.fn(async () => {
        throw new Error("取得してはならない");
      });

      const result = await prepareData(
        options(root, { osmPbf: undefined, fetch: fetchOsm }).value,
      );

      expect(result.geocodeIndex).toBe("reused");
      expect(result.walkNetwork).toBe("reused");
      expect(result.toilets).toBe("reused");
      expect(fetchOsm).not.toHaveBeenCalled();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("取得から30日を超えた抽出は生成物が新しくても取得し直し、3つの生成物を作り直す", async () => {
    const root = prepareProjectRoot();
    try {
      const cache = join(root, "data", "state", "cache");
      mkdirSync(cache, { recursive: true });
      const pbfPath = join(cache, "JP-13-latest.osm.pbf");
      writeFileSync(pbfPath, "old");
      const oldExtractAt = new Date(
        Date.parse(NOW) - 31 * 24 * 60 * 60 * 1000,
      );
      utimesSync(pbfPath, oldExtractAt, oldExtractAt);
      await prepareData(
        options(root, {
          osmPbf: { path: pbfPath, osmExtractAt: oldExtractAt },
        }).value,
      );
      const fetchOsm = jest.fn(async () =>
        streamedResponse(new TextEncoder().encode("new")),
      );

      const result = await prepareData(
        options(root, { osmPbf: undefined, fetch: fetchOsm }).value,
      );

      expect(fetchOsm).toHaveBeenCalledTimes(1);
      expect(result.geocodeIndex).toBe("generated");
      expect(result.walkNetwork).toBe("generated");
      expect(result.toilets).toBe("generated");
      const extractAts = ["geocode-index.json", "walk-network.json", "toilets.json"].map(
        (fileName) => readArtifactEnvelope(root, fileName).osmExtractAt,
      );
      expect(new Set(extractAts).size).toBe(1);
      expect(extractAts[0]).not.toBe(oldExtractAt.toISOString());
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("OSM抽出を取得できなければ失敗し生成物を書かない", async () => {
    const root = prepareProjectRoot();
    try {
      await expect(
        prepareData(
          options(root, {
            osmPbf: undefined,
            fetch: async () => failedResponse(503),
          }).value,
        ),
      ).rejects.toThrow(/OSM抽出の取得に失敗しました/);

      expect(existsSync(join(root, "data", "state", "geocode-index.json"))).toBe(false);
      expect(existsSync(join(root, "data", "state", "walk-network.json"))).toBe(false);
      expect(existsSync(join(root, "data", "state", "toilets.json"))).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("取得後に生成で失敗した次の実行は取得し直さず作り直す", async () => {
    const root = prepareProjectRoot();
    try {
      const cache = join(root, "data", "state", "cache");
      mkdirSync(cache, { recursive: true });
      const pbfPath = join(cache, "JP-13-latest.osm.pbf");
      writeFileSync(pbfPath, "old");
      const oldExtractAt = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
      utimesSync(pbfPath, oldExtractAt, oldExtractAt);
      await prepareData(
        options(root, {
          now: () => new Date(),
          osmPbf: { path: pbfPath, osmExtractAt: oldExtractAt },
        }).value,
      );
      const fetchOsm = jest.fn(async () =>
        streamedResponse(new TextEncoder().encode("new")),
      );

      await expect(
        prepareData(
          options(root, {
            now: () => new Date(),
            osmPbf: undefined,
            fetch: fetchOsm,
            openOsm: async () => {
              throw new Error("OSM抽出の生成に失敗しました");
            },
          }).value,
        ),
      ).rejects.toThrow(/OSM抽出の生成に失敗しました/);
      expect(fetchOsm).toHaveBeenCalledTimes(1);

      const nextFetch = jest.fn(async () => {
        throw new Error("取得してはならない");
      });
      const result = await prepareData(
        options(root, {
          now: () => new Date(),
          osmPbf: undefined,
          fetch: nextFetch,
        }).value,
      );

      expect(nextFetch).not.toHaveBeenCalled();
      expect(result.geocodeIndex).toBe("generated");
      expect(result.walkNetwork).toBe("generated");
      expect(result.toilets).toBe("generated");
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
