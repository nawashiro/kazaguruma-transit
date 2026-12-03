/** @jest-environment node */

import { mkdir, mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  demTileOf,
  demPixelOf,
  decodeDemValue,
  createDemReader,
  DEM_NO_DATA,
} from "../lib/dem-tile";

function responseOf(bytes: Buffer): Response {
  return {
    ok: true,
    status: 200,
    arrayBuffer: async () =>
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  } as unknown as Response;
}

describe("demTileOf", () => {
  it("緯度経度からズームレベル15のタイル座標を求める", () => {
    expect(demTileOf({ lat: 35.701716, lng: 139.755186 }, 15)).toEqual({
      x: 29104,
      y: 12901,
    });
  });

  it("ズームレベルを下げるとタイル座標が半分になる", () => {
    expect(demTileOf({ lat: 35.701716, lng: 139.755186 }, 14)).toEqual({
      x: 14552,
      y: 6450,
    });
  });
});

describe("demPixelOf", () => {
  it("タイル内の画素位置を求める", () => {
    const tile = demTileOf({ lat: 35.701716, lng: 139.755186 }, 15);
    expect(demPixelOf({ lat: 35.701716, lng: 139.755186 }, tile, 15)).toEqual({
      x: 211,
      y: 5,
    });
  });

  it("タイルの外へ出る画素を端へ寄せる", () => {
    const tile = { x: 29104, y: 12901 };
    expect(demPixelOf({ lat: 35.72, lng: 139.78 }, tile, 15)).toEqual({
      x: 255,
      y: 0,
    });
  });
});

describe("decodeDemValue", () => {
  it("2^23未満の画素値をそのまま標高にする", () => {
    expect(decodeDemValue(0, 1, 0)).toBeCloseTo(2.56, 6);
    expect(decodeDemValue(0, 0, 0)).toBe(0);
  });

  it("欠測の画素値をnullにする", () => {
    expect(decodeDemValue(128, 0, 0)).toBeNull();
  });

  it("2^23を超える画素値を負の標高にする", () => {
    // 255*65536 + 254*256 + 212 = 2^24 - 300 なので -3.00m。
    expect(decodeDemValue(255, 254, 212)).toBeCloseTo(-3, 6);
  });

  it("欠測を表す定数を公開する", () => {
    expect(DEM_NO_DATA).toBe(0x800000);
  });
});

/** 全面が同じ画素値のタイル。読み取り位置によらず同じ標高になる。 */
function decodedTile(red: number, green: number, blue: number) {
  const data = Buffer.alloc(256 * 256 * 3);
  for (let offset = 0; offset < data.length; offset += 3) {
    data[offset] = red;
    data[offset + 1] = green;
    data[offset + 2] = blue;
  }
  return { width: 256, height: 256, channels: 3, data };
}

describe("createDemReader", () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "dem-tile-"));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  const point = { lat: 35.701716, lng: 139.755186 };

  it("5mメッシュで値が取れるときは1回だけ取得する", async () => {
    const uris: string[] = [];
    const reader = await createDemReader({
      cacheDirectory: directory,
      now: () => new Date("2026-11-29T00:00:00.000Z"),
      fetch: async (uri) => {
        uris.push(uri);
        return responseOf(Buffer.from("tile"));
      },
      decodePng: async () => decodedTile(0, 1, 0),
      report: () => undefined,
    });

    const elevation = await reader.elevationAt(point);

    expect(elevation).toBeCloseTo(2.56, 6);
    expect(uris).toHaveLength(1);
    expect(uris[0]).toContain("/xyz/dem5a_png/15/29104/12901.png");
  });

  it("5mメッシュが欠測のときはズームレベル14の10mメッシュを読む", async () => {
    const uris: string[] = [];
    const reader = await createDemReader({
      cacheDirectory: directory,
      now: () => new Date("2026-11-29T00:00:00.000Z"),
      fetch: async (uri) => {
        uris.push(uri);
        return responseOf(Buffer.from(uri.includes("dem_png") ? "ten" : "five"));
      },
      decodePng: async (bytes) =>
        bytes.toString() === "ten" ? decodedTile(0, 0, 100) : decodedTile(128, 0, 0),
      report: () => undefined,
    });

    const elevation = await reader.elevationAt(point);

    expect(elevation).toBeCloseTo(1, 6);
    expect(uris).toHaveLength(2);
    expect(uris[1]).toContain("/xyz/dem_png/14/14552/6450.png");
  });

  it("30日以内の取得物があるときは取得しない", async () => {
    const cachePath = join(directory, "dem5a_png_15_29104_12901.png");
    await mkdir(directory, { recursive: true });
    await writeFile(cachePath, "cached");
    const fetched: string[] = [];
    const reader = await createDemReader({
      cacheDirectory: directory,
      now: () => new Date("2026-11-29T00:00:00.000Z"),
      fetch: async (uri) => {
        fetched.push(uri);
        return responseOf(Buffer.from("tile"));
      },
      decodePng: async () => decodedTile(0, 2, 0),
      report: () => undefined,
    });

    const elevation = await reader.elevationAt(point);

    expect(elevation).toBeCloseTo(5.12, 6);
    expect(fetched).toHaveLength(0);
  });

  it("30日を超えた取得物は取り直す", async () => {
    const cachePath = join(directory, "dem5a_png_15_29104_12901.png");
    await mkdir(directory, { recursive: true });
    await writeFile(cachePath, "stale");
    await utimes(cachePath, new Date("2026-10-01T00:00:00.000Z"), new Date("2026-10-01T00:00:00.000Z"));
    const fetched: string[] = [];
    const reader = await createDemReader({
      cacheDirectory: directory,
      now: () => new Date("2026-11-29T00:00:00.000Z"),
      fetch: async (uri) => {
        fetched.push(uri);
        return responseOf(Buffer.from("tile"));
      },
      decodePng: async () => decodedTile(0, 1, 0),
      report: () => undefined,
    });

    await reader.elevationAt(point);

    expect(fetched).toHaveLength(1);
  });

  it("取得に失敗したときは例外を投げる", async () => {
    const reader = await createDemReader({
      cacheDirectory: directory,
      now: () => new Date("2026-11-29T00:00:00.000Z"),
      fetch: async () => ({ ok: false, status: 503 }) as Response,
      decodePng: async () => decodedTile(0, 1, 0),
      report: () => undefined,
    });

    await expect(reader.elevationAt(point)).rejects.toThrow(/標高タイル/);
  });

  it("どちらのメッシュにも値がないときはnullを返す", async () => {
    const reader = await createDemReader({
      cacheDirectory: directory,
      now: () => new Date("2026-11-29T00:00:00.000Z"),
      fetch: async () => responseOf(Buffer.from("tile")),
      decodePng: async () => decodedTile(128, 0, 0),
      report: () => undefined,
    });

    expect(await reader.elevationAt(point)).toBeNull();
  });
});
