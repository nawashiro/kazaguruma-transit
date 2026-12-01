/** @jest-environment node */

import sharp from "sharp";

import { renderPrintMap } from "../map-image";
import { mapViewport } from "../map-projection";

const START: [number, number] = [139.7499, 35.6901];
const END: [number, number] = [139.7532, 35.6941];

const viewport = mapViewport([START, END], { width: 512, height: 512 });

/** 一色で塗った偽のタイルを返す。 */
function solidTile(color: string): Promise<Buffer> {
  return sharp({
    create: { width: 256, height: 256, channels: 3, background: color },
  })
    .png()
    .toBuffer();
}

const tileFetcher = () => ({
  tile: async () => solidTile("#dddddd"),
});

async function darkPixels(png: Buffer): Promise<number> {
  const { data } = await sharp(png)
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let count = 0;
  for (const value of data) {
    if (value < 64) count += 1;
  }
  return count;
}

describe("renderPrintMap", () => {
  it("1チャンネルのグレースケール画像を返す", async () => {
    const png = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
    });

    const metadata = await sharp(png).metadata();
    expect(metadata.channels).toBe(1);
    expect(metadata.space).toBe("b-w");
  });

  it("指定した画素数の画像を返す", async () => {
    const png = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
    });

    const metadata = await sharp(png).metadata();
    expect(metadata.width).toBe(512);
    expect(metadata.height).toBe(512);
  });

  it("折れ線が2点未満なら線を引かない", async () => {
    const withoutLine = await renderPrintMap({
      viewport,
      path: [START],
      start: START,
      end: END,
      tiles: tileFetcher(),
    });
    const withLine = await renderPrintMap({
      viewport,
      path: [START, END],
      start: START,
      end: END,
      tiles: tileFetcher(),
    });

    expect(await darkPixels(withLine)).toBeGreaterThan(
      await darkPixels(withoutLine),
    );
  });

  it("地点のマーカーを置く", async () => {
    const png = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
    });

    expect(await darkPixels(png)).toBeGreaterThan(0);
  });

  it("タイルを1枚でも取得できなければ例外を投げる", async () => {
    const failing = {
      tile: async () => {
        throw new Error("地図タイルを取得できません: 404");
      },
    };

    await expect(
      renderPrintMap({
        viewport,
        path: [],
        start: START,
        end: END,
        tiles: failing,
      }),
    ).rejects.toThrow(/地図タイル/);
  });
});
