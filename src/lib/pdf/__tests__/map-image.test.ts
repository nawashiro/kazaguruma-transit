/** @jest-environment node */

import sharp from "sharp";

import { loadPrintFonts } from "../font-set";
import { MARKER_DIAMETER } from "../icons";
import { renderPrintMap } from "../map-image";
import {
  MAX_DISPLAY_ZOOM,
  TILE_MAX_ZOOM,
  mapPixelSize,
  mapViewport,
  projectToViewport,
  worldPixelToLngLat,
} from "../map-projection";
import {
  PRINTED_TOILET_NAME_GAP,
  PRINTED_TOILET_NAME_LINE_HEIGHT,
} from "../printed-toilet-labels";
import {
  printFontsAvailable,
  printFontsDirectory,
} from "../test-support/print-fonts";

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

/** 白を重ねる濃さ。幕を重ねたタイルとの比較に使う。 */
const VEIL_OPACITY = 0.25;

/** 1チャンネルの生画素を返す。 */
async function levels(png: Buffer): Promise<Buffer> {
  return sharp(png).greyscale().removeAlpha().raw().toBuffer();
}

/** 生画素を小さい順に並べたもの。 */
function sortedLevels(data: Buffer): number[] {
  return [...data].sort((left, right) => left - right);
}

/** 地色の明度。タイルの一色がそのまま写る中央値を取る。 */
function groundLevel(levels: number[]): number {
  return levels[Math.floor(levels.length * 0.5)];
}

/** インクの明度。線とマーカーの最も濃い画素を取る。 */
function inkLevel(levels: number[]): number {
  return levels[0];
}

/** 白の幕を0.25重ねたタイル。幕を重ねた地図の見本を作る。 */
async function veiledTile(color: string): Promise<Buffer> {
  const tile = await solidTile(color);
  return sharp(tile)
    .composite([
      {
        input: Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#ffffff" opacity="${VEIL_OPACITY}"/></svg>`,
        ),
      },
    ])
    .flatten({ background: "#ffffff" })
    .removeAlpha()
    .png()
    .toBuffer();
}

/** 一色で塗ったタイルを返す取得元。 */
const tilesOf = (makeTile: () => Promise<Buffer>) => ({
  tile: async () => makeTile(),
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

  it("番号の印を置く", async () => {
    const digits = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
      startMark: { step: 1, path: "M6 6L18 18L6 18Z" },
      endMark: { step: 2, path: "M6 6L18 6L18 18Z" },
    });

    const metadata = await sharp(digits).metadata();

    expect(metadata.channels).toBe(1);
    expect(metadata.width).toBe(512);
    expect(await darkPixels(digits)).toBeGreaterThan(0);
  });

  it("番号の印と地点の印を、同じ地図に混ぜられる", async () => {
    const mixed = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
      startMark: { step: 1, path: "M6 6L18 18L6 18Z" },
      endMark: { kind: "stop" },
    });

    const metadata = await sharp(mixed).metadata();

    expect(metadata.channels).toBe(1);
    expect(await darkPixels(mixed)).toBeGreaterThan(0);
  });

  it("印を渡さなければ、両端を地点として描く", async () => {
    const plain = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
    });
    const explicit = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
      startMark: { kind: "place" },
      endMark: { kind: "place" },
    });

    expect(await darkPixels(plain)).toBe(await darkPixels(explicit));
  });

  it("タイルと線の濃淡を、そのまま階調へ落とす", async () => {
    const png = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
    });
    const drawn = sortedLevels(await levels(png));

    // 偽のタイルは#dddddd、線とマーカーは#111111。幕を重ねると、どちらも
    // 白へ寄ってこの明度にはならない。
    expect(groundLevel(drawn)).toBe(0xdd);
    expect(inkLevel(drawn)).toBe(0x11);
  });

  it("幕を重ねたタイルより、タイルの濃淡が濃い", async () => {
    const tileColor = "#777777";
    const drawn = sortedLevels(
      await levels(
        await renderPrintMap({
          viewport,
          path: [],
          start: START,
          end: END,
          tiles: tilesOf(() => solidTile(tileColor)),
        }),
      ),
    );
    const veiled = sortedLevels(
      await levels(
        await renderPrintMap({
          viewport,
          path: [],
          start: START,
          end: END,
          tiles: tilesOf(() => veiledTile(tileColor)),
        }),
      ),
    );

    // 幕を重ねたタイルは0x77から白へ寄る。幕を重ねなければ、タイルの
    // 濃淡がそのまま写る。
    expect(groundLevel(drawn)).toBe(0x77);
    expect(groundLevel(veiled)).toBeGreaterThan(0x77);
  });

  it("枠の端がタイルの端に重なっても、枠と同じ画素数の画像を返す", async () => {
    // 千代田区役所（OSM要素の座標）と最寄り停留所。地点が近く、枠の下端が
    // タイルの端と1画素だけ重なる組み合わせ。
    const points: [number, number][] = [
      [139.753241, 35.694049],
      [139.7533119, 35.694005],
      [139.753191, 35.693989],
      [139.753252, 35.693963],
    ];
    const tight = mapViewport(
      points,
      mapPixelSize({ width: 547.28, height: 331.385 }),
    );
    const png = await renderPrintMap({
      viewport: tight,
      path: [],
      start: points[1],
      end: points[0],
      tiles: tileFetcher(),
    });
    const metadata = await sharp(png).metadata();

    expect(metadata.width).toBe(tight.width);
    expect(metadata.height).toBe(tight.height);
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

  it("表示ズーム20の地図は、タイル19を2倍に拡大して組む", async () => {
    const points: [number, number][] = [START, [START[0] + 0.0001, START[1]]];
    const tight = mapViewport(points, { width: 512, height: 512 });
    const requested: number[] = [];
    const recording = {
      tile: async (zoom: number) => {
        requested.push(zoom);
        return solidTile("#dddddd");
      },
    };

    expect(tight.zoom).toBe(MAX_DISPLAY_ZOOM);

    const png = await renderPrintMap({
      viewport: tight,
      path: [],
      start: points[0],
      end: points[1],
      tiles: recording,
    });
    const metadata = await sharp(png).metadata();

    expect(requested.length).toBeGreaterThan(0);
    for (const zoom of requested) {
      expect(zoom).toBe(TILE_MAX_ZOOM);
    }
    expect(metadata.width).toBe(512);
    expect(metadata.height).toBe(512);
  });

  it("タイルを求めるズームは整数で、配信元の上限を越えない", async () => {
    const requested: number[] = [];
    const recording = {
      tile: async (zoom: number) => {
        requested.push(zoom);
        return solidTile("#dddddd");
      },
    };

    await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: recording,
    });

    expect(requested.length).toBeGreaterThan(0);
    for (const zoom of requested) {
      expect(Number.isInteger(zoom)).toBe(true);
      expect(zoom).toBeLessThanOrEqual(TILE_MAX_ZOOM);
    }
  });

  it("表示ズームが18.515の地図でも組める", async () => {
    // 科学技術館の降車停留所から目的地までの徒歩区間。配信元は小数のズームを
    // 受け付けず、400を返す。
    const points: [number, number][] = [
      [139.753191, 35.693989],
      [139.753141, 35.69401],
      [139.753009, 35.693869],
      [139.753053, 35.692057],
      [139.752338, 35.691671],
      [139.752604, 35.691366],
      [139.752666, 35.6913],
      [139.753241, 35.694049],
    ];
    const fractional = mapViewport(
      points,
      mapPixelSize({ width: 547.28, height: 356.945 }),
    );
    const requested: number[] = [];
    const accepting = {
      tile: async (zoom: number) => {
        if (!Number.isInteger(zoom)) {
          throw new Error(`地図タイルを取得できません: ${zoom} (400)`);
        }
        requested.push(zoom);
        return solidTile("#dddddd");
      },
    };

    expect(Number.isInteger(fractional.zoom)).toBe(false);

    const png = await renderPrintMap({
      viewport: fractional,
      path: [],
      start: points[0],
      end: points[points.length - 1],
      tiles: accepting,
    });

    const metadata = await sharp(png).metadata();
    expect(metadata.width).toBe(fractional.width);
    expect(metadata.height).toBe(fractional.height);
    expect(requested.length).toBeGreaterThan(0);
  });
});


async function grayPixels(
  png: Buffer,
): Promise<{ data: Buffer; width: number }> {
  const { data, info } = await sharp(png)
    .greyscale()
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width };
}

/** 中心から半径内の画素の並び。 */
async function pixelsInCircle(
  png: Buffer,
  center: readonly [number, number],
  radius: number,
): Promise<number[]> {
  const { data, width } = await grayPixels(png);
  const values: number[] = [];
  const height = data.length / width;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = x + 0.5 - center[0];
      const dy = y + 0.5 - center[1];
      if (dx * dx + dy * dy <= radius * radius) {
        values.push(data[y * width + x]);
      }
    }
  }
  return values;
}

async function darkPixelsInRect(
  png: Buffer,
  rect: {
    readonly left: number;
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
  },
): Promise<number> {
  const { data, width } = await grayPixels(png);
  const height = data.length / width;
  let count = 0;
  for (
    let y = Math.max(0, Math.floor(rect.top));
    y < Math.min(height, Math.ceil(rect.bottom));
    y += 1
  ) {
    for (
      let x = Math.max(0, Math.floor(rect.left));
      x < Math.min(width, Math.ceil(rect.right));
      x += 1
    ) {
      if (data[y * width + x] < 64) {
        count += 1;
      }
    }
  }
  return count;
}

describe("renderPrintMapのトイレ", () => {
  const toiletPosition: [number, number] = [139.7515, 35.6921];

  it("トイレの記号を置く", async () => {
    const without = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
    });
    const withToilet = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
      toilets: [{ position: toiletPosition, accessible: false, name: null }],
    });

    expect(withToilet.equals(without)).toBe(false);
  });

  it("車いすの可否でトイレの絵を描き分ける", async () => {
    const accessible = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
      toilets: [{ position: toiletPosition, accessible: true, name: null }],
    });
    const plain = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
      toilets: [{ position: toiletPosition, accessible: false, name: null }],
    });

    expect(accessible.equals(plain)).toBe(false);
  });

  it("トイレを渡さない画像は変わらない", async () => {
    const omitted = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
    });
    const empty = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
      toilets: [],
    });

    expect(empty.equals(omitted)).toBe(true);
  });

  it("トイレの記号を経路の地点のマーカーより下に描く", async () => {
    const onlyPlace = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
      startMark: { kind: "place" },
    });
    const layered = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
      startMark: { kind: "place" },
      toilets: [{ position: START, accessible: true, name: null }],
    });
    const center = projectToViewport(viewport, START);

    expect(layered.equals(onlyPlace)).toBe(false);
    expect(await pixelsInCircle(layered, center, 20)).toEqual(
      await pixelsInCircle(onlyPlace, center, 20),
    );
  });
});

const fontDirectory = printFontsDirectory();

const describeIfFonts = printFontsAvailable(fontDirectory)
  ? describe
  : describe.skip;

describeIfFonts("renderPrintMapのトイレの名前", () => {
  const fonts = printFontsAvailable(fontDirectory)
    ? loadPrintFonts(fontDirectory)
    : undefined;
  const toiletPosition: [number, number] = [139.7515, 35.6921];
  const center = projectToViewport(viewport, toiletPosition);

  it("名前のあるトイレは記号の直下中央に文字を描く", async () => {
    const named = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
      toilets: [{ position: toiletPosition, accessible: false, name: "公衆トイレ" }],
      toiletNameFont: fonts!.bold,
    });
    const nameless = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
      toilets: [{ position: toiletPosition, accessible: false, name: null }],
      toiletNameFont: fonts!.bold,
    });
    const labelTop =
      center[1] + MARKER_DIAMETER / 2 + PRINTED_TOILET_NAME_GAP;
    const rect = {
      left: center[0] - 100,
      top: labelTop,
      right: center[0] + 100,
      bottom: labelTop + PRINTED_TOILET_NAME_LINE_HEIGHT,
    };

    expect(await darkPixelsInRect(named, rect)).toBeGreaterThan(0);
    expect(await darkPixelsInRect(nameless, rect)).toBe(0);
    const metadata = await sharp(named).metadata();
    expect(metadata.channels).toBe(1);
    expect(metadata.space).toBe("b-w");
  });

  it("名前の無いトイレは書体を渡しても従来と同じ画像になる", async () => {
    const withoutFont = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
      toilets: [{ position: toiletPosition, accessible: false, name: null }],
    });
    const withFont = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
      toilets: [{ position: toiletPosition, accessible: false, name: null }],
      toiletNameFont: fonts!.bold,
    });

    expect(withFont.equals(withoutFont)).toBe(true);
  });

  it("名前が地点のマーカーに重なる場合も、マーカーを上に描く", async () => {
    const startCenter = projectToViewport(viewport, START);
    const world = worldPixelToLngLat(
      [viewport.left + startCenter[0], viewport.top + startCenter[1] - 40],
      viewport.zoom,
    );
    const toiletPositionOverMarker: [number, number] = [world[0], world[1]];
    const onlyMarker = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
      startMark: { kind: "place" },
    });
    const layered = await renderPrintMap({
      viewport,
      path: [],
      start: START,
      end: END,
      tiles: tileFetcher(),
      startMark: { kind: "place" },
      toilets: [
        {
          position: toiletPositionOverMarker,
          accessible: true,
          name: "あ".repeat(10),
        },
      ],
      toiletNameFont: fonts!.bold,
    });

    expect(layered.equals(onlyMarker)).toBe(false);
    expect(await pixelsInCircle(layered, startCenter, 20)).toEqual(
      await pixelsInCircle(onlyMarker, startCenter, 20),
    );
  });
});
