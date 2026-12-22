/** @jest-environment node */

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  artifactReuseDecision,
  createArtifactEnvelope,
  inputsDigest,
  readArtifactPlacesForDigest,
  resolveStatePaths,
  type ArtifactEnvelope,
} from "../lib/artifact-state";

const NOW = new Date("2026-11-29T00:00:00Z");
const ENVELOPE: ArtifactEnvelope = {
  version: 3,
  generatedAt: "2026-11-20T00:00:00.000Z",
  osmExtractAt: "2026-11-20T00:00:00.000Z",
  inputsDigest: "abc",
};

function decision(overrides: {
  envelope?: ArtifactEnvelope | null;
  version?: number;
  inputsDigest?: string;
  osmExtractAt?: string;
}) {
  return artifactReuseDecision({
    envelope: overrides.envelope === undefined ? ENVELOPE : overrides.envelope,
    version: overrides.version ?? 3,
    inputsDigest: overrides.inputsDigest ?? "abc",
    osmExtractAt: overrides.osmExtractAt ?? "2026-11-20T00:00:00.000Z",
  });
}

describe("artifactReuseDecision", () => {
  it("条件をすべて満たすときだけ再利用する", () => {
    expect(decision({})).toEqual({ reuse: true, reason: "fresh" });
  });

  it("生成物がないときは再利用しない", () => {
    expect(decision({ envelope: null })).toEqual({
      reuse: false,
      reason: "missing",
    });
  });

  it("versionが違うときは再利用しない", () => {
    expect(decision({ version: 4 })).toEqual({
      reuse: false,
      reason: "version",
    });
  });

  it("生成から30日を超えても現在の抽出と一致すれば再利用する", () => {
    expect(
      decision({
        envelope: {
          ...ENVELOPE,
          generatedAt: "2026-01-01T00:00:00.000Z",
        },
      }),
    ).toEqual({ reuse: true, reason: "fresh" });
  });

  it("封筒の抽出取得時刻が現在の抽出と異なるときは再利用しない", () => {
    expect(
      decision({ osmExtractAt: "2026-11-21T00:00:00.000Z" }),
    ).toEqual({ reuse: false, reason: "extract" });
  });

  it("入力のダイジェストが違うときは再利用しない", () => {
    expect(decision({ inputsDigest: "changed" })).toEqual({
      reuse: false,
      reason: "inputs",
    });
  });

  it("封筒が欠けた生成物は再利用しない", () => {
    expect(
      decision({ envelope: { version: 3 } as unknown as ArtifactEnvelope }),
    ).toEqual({ reuse: false, reason: "envelope" });
  });

  it("生成日時が読めない封筒は再利用しない", () => {
    expect(
      decision({
        envelope: { ...ENVELOPE, generatedAt: "きのう" },
      }),
    ).toEqual({ reuse: false, reason: "envelope" });
  });
});

describe("createArtifactEnvelope", () => {
  it("生成日時をISO 8601で持ち、封筒の4項目をそろえる", () => {
    const envelope = createArtifactEnvelope({
      version: 3,
      osmExtractAt: "2026-11-20T00:00:00.000Z",
      inputsDigest: "abc",
      now: NOW,
    });

    expect(envelope).toEqual({
      version: 3,
      generatedAt: "2026-11-29T00:00:00.000Z",
      osmExtractAt: "2026-11-20T00:00:00.000Z",
      inputsDigest: "abc",
    });
  });
});

describe("inputsDigest", () => {
  const stops = [
    { id: "a", lat: 35.69, lon: 139.75 },
    { id: "b", lat: 35.7, lon: 139.76 },
  ];
  const places = [
    { id: "urn:uuid:1", walkMeters: 100 },
    { id: "urn:uuid:2", walkMeters: 200 },
  ];

  it("同じ入力からは同じ値になる", () => {
    expect(inputsDigest({ stops, places })).toBe(inputsDigest({ stops, places }));
  });

  it("停留所が1件増えると変わる", () => {
    expect(
      inputsDigest({
        stops: [...stops, { id: "c", lat: 35.71, lon: 139.77 }],
        places,
      }),
    ).not.toBe(inputsDigest({ stops, places }));
  });

  it("停留所の順序が違っても同じ値になる", () => {
    expect(inputsDigest({ stops: [...stops].reverse(), places })).toBe(
      inputsDigest({ stops, places }),
    );
  });

  it("場所artifactの徒歩距離が変わると変わる", () => {
    expect(
      inputsDigest({
        stops,
        places: [{ ...places[0], walkMeters: 101 }, places[1]],
      }),
    ).not.toBe(inputsDigest({ stops, places }));
  });

  it("場所artifactを読めないときは、読めた場合と違う値になる", () => {
    expect(inputsDigest({ stops, places: null })).not.toBe(
      inputsDigest({ stops, places }),
    );
  });

  it("場所artifactを読めない状態どうしでは同じ値になる", () => {
    expect(inputsDigest({ stops, places: null })).toBe(
      inputsDigest({ stops, places: null }),
    );
  });
});

describe("readArtifactPlacesForDigest", () => {
  const artifact = {
    sources: {
      locations: [
        {
          categoryId: "1302",
          locations: [
            { id: "urn:uuid:1", walkMeters: 100 },
            { id: "urn:uuid:2" },
          ],
        },
        {
          categoryId: "0702",
          locations: [{ id: "urn:uuid:1", walkMeters: 100 }],
        },
      ],
    },
  };

  it("同じ地点を1件にまとめ、徒歩距離を残す", () => {
    expect(readArtifactPlacesForDigest(artifact)).toEqual([
      { id: "urn:uuid:1", walkMeters: 100 },
      { id: "urn:uuid:2" },
    ]);
  });

  it("形式を読めないときはnullを返す", () => {
    expect(readArtifactPlacesForDigest({})).toBeNull();
    expect(readArtifactPlacesForDigest(null)).toBeNull();
  });

  it("施設のOSM要素をダイジェストの入力に含める", () => {
    const withElement = {
      sources: {
        locations: [
          {
            categoryId: "1302",
            locations: [
              { id: "urn:uuid:1", osmElement: { type: "node", id: 42 } },
            ],
          },
        ],
      },
    };
    expect(readArtifactPlacesForDigest(withElement)).toEqual([
      { id: "urn:uuid:1", osmElement: { type: "node", id: 42 } },
    ]);
    expect(
      inputsDigest({
        stops: [],
        places: readArtifactPlacesForDigest(withElement),
      }),
    ).not.toBe(
      inputsDigest({ stops: [], places: readArtifactPlacesForDigest(artifact) }),
    );
  });
});

describe("resolveStatePaths", () => {
  it("既定ではリポジトリ直下のdata/stateを使う", () => {
    const paths = resolveStatePaths({ cwd: "/work", env: {} });

    expect(paths.root).toBe("/work/data/state");
    expect(paths.walkNetwork).toBe("/work/data/state/walk-network.json");
    expect(paths.geocodeIndex).toBe("/work/data/state/geocode-index.json");
    expect(paths.toilets).toBe("/work/data/state/toilets.json");
    expect(paths.cache).toBe("/work/data/state/cache");
  });

  it("相対パスの指定はcwdから解決する", () => {
    const paths = resolveStatePaths({
      cwd: "/work",
      env: { DATA_STATE_DIR: ".jest/state" },
    });

    expect(paths.root).toBe("/work/.jest/state");
  });

  it("絶対パスの指定はそのまま使う", () => {
    const paths = resolveStatePaths({
      cwd: "/work",
      env: { DATA_STATE_DIR: "/var/lib/kazaguruma" },
    });

    expect(paths.root).toBe("/var/lib/kazaguruma");
    expect(paths.cache).toBe("/var/lib/kazaguruma/cache");
  });

  it("空の指定は既定に戻す", () => {
    expect(resolveStatePaths({ cwd: "/work", env: { DATA_STATE_DIR: "" } }).root).toBe(
      "/work/data/state",
    );
  });
});

describe("resolveStatePathsのファイル操作", () => {
  it("親ディレクトリを作れる", async () => {
    const { ensureStateDirectories } = await import("../lib/artifact-state");
    const directory = mkdtempSync(join(tmpdir(), "state-"));
    try {
      const paths = resolveStatePaths({
        cwd: directory,
        env: { DATA_STATE_DIR: "nested/state" },
      });
      await ensureStateDirectories(paths);

      const { existsSync } = await import("node:fs");
      expect(existsSync(paths.root)).toBe(true);
      expect(existsSync(paths.cache)).toBe(true);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
