/** @jest-environment node */

import {
  TOILET_ARTIFACT_VERSION,
  parseToiletArtifact,
  resolveToiletArtifactPath,
  serializeToiletArtifact,
  type ToiletArtifact,
} from "../toilet-artifact";

function artifact(): ToiletArtifact {
  return {
    version: TOILET_ARTIFACT_VERSION,
    generatedAt: "2026-12-01T00:00:00.000Z",
    osmExtractAt: "2026-11-30T00:00:00.000Z",
    inputsDigest: "abc",
    toilets: [
      {
        element: { type: "node", id: 1 },
        lat: 35.69,
        lng: 139.75,
        name: "公衆トイレA",
        wheelchair: "yes",
        accessCustomers: false,
        fee: false,
        hostKind: "standalone",
      },
      {
        element: { type: "way", id: 20 },
        lat: 35.691,
        lng: 139.751,
        name: null,
        wheelchair: null,
        accessCustomers: true,
        fee: true,
        hostKind: "other",
      },
    ],
  };
}

describe("parseToiletArtifact", () => {
  it("正しいトイレ情報の生成物を受け付ける", () => {
    const parsed = parseToiletArtifact(artifact());

    expect(parsed).toEqual(artifact());
  });

  it("シリアライズしたものを読み戻せる", () => {
    const parsed = parseToiletArtifact(
      JSON.parse(serializeToiletArtifact(artifact())),
    );

    expect(parsed).toEqual(artifact());
  });

  it("versionが違えば拒否する", () => {
    expect(() =>
      parseToiletArtifact({ ...artifact(), version: TOILET_ARTIFACT_VERSION + 1 }),
    ).toThrow("version");
  });

  it("版1の生成物を拒否する", () => {
    expect(() =>
      parseToiletArtifact({ ...artifact(), version: 1 }),
    ).toThrow("version");
  });

  it("版2の生成物を拒否する", () => {
    expect(() =>
      parseToiletArtifact({ ...artifact(), version: 2 }),
    ).toThrow("version");
  });

  it("未知の宿主種別を拒否する", () => {
    const value = artifact();
    (value.toilets[0] as { hostKind: unknown }).hostKind = "school";
    expect(() => parseToiletArtifact(value)).toThrow("hostKind");
  });

  it("名前をシリアライズして読み戻す", () => {
    const serialized = JSON.parse(serializeToiletArtifact(artifact())) as {
      toilets: Array<{ name?: unknown }>;
    };

    expect(serialized.toilets[0]?.name).toBe("公衆トイレA");
    expect(serialized.toilets[1]?.name).toBeNull();
  });

  it("名前が文字列でもnullでもなければ拒否する", () => {
    const value = artifact();
    (value.toilets[0] as { name: unknown }).name = 1;
    expect(() => parseToiletArtifact(value)).toThrow("name");
  });

  it("封筒が欠けていれば拒否する", () => {
    expect(() =>
      parseToiletArtifact({ ...artifact(), inputsDigest: "" }),
    ).toThrow("inputsDigest");
  });

  it("toiletsが配列でなければ拒否する", () => {
    expect(() =>
      parseToiletArtifact({ ...artifact(), toilets: {} }),
    ).toThrow("toilets");
  });

  it("relationをトイレとして拒否する", () => {
    const value = artifact();
    value.toilets[0].element = { type: "relation", id: 1 } as never;
    expect(() => parseToiletArtifact(value)).toThrow("element.type");
  });

  it("座標が有限でなければ拒否する", () => {
    const value = artifact();
    value.toilets[0].lat = Number.NaN;
    expect(() => parseToiletArtifact(value)).toThrow("lat");
  });

  it("未知の車いすの値を拒否する", () => {
    const value = artifact();
    (value.toilets[0] as { wheelchair: unknown }).wheelchair = "unknown";
    expect(() => parseToiletArtifact(value)).toThrow("wheelchair");
  });

  it("accessCustomersとfeeが真偽値でなければ拒否する", () => {
    const value = artifact();
    (value.toilets[0] as { accessCustomers: unknown }).accessCustomers = "yes";
    expect(() => parseToiletArtifact(value)).toThrow("accessCustomers");
  });

  it("同じOSM要素の重複を拒否する", () => {
    const value = artifact();
    value.toilets.push({ ...value.toilets[0] });
    expect(() => parseToiletArtifact(value)).toThrow("重複");
  });
});

describe("resolveToiletArtifactPath", () => {
  it("既定ではdata/state/toilets.jsonを使う", () => {
    expect(
      resolveToiletArtifactPath({ cwd: "/work", env: {} }),
    ).toBe("/work/data/state/toilets.json");
  });

  it("DATA_STATE_DIRの指定に従う", () => {
    expect(
      resolveToiletArtifactPath({
        cwd: "/work",
        env: { DATA_STATE_DIR: ".jest/state" },
      }),
    ).toBe("/work/.jest/state/toilets.json");
  });
});
