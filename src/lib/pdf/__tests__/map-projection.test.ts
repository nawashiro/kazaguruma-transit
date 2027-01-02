/** @jest-environment node */

import {
  MAP_PIXEL_WIDTH,
  MAX_DISPLAY_ZOOM,
  MIN_ZOOM,
  TILE_MAX_ZOOM,
  chooseZoom,
  lngLatToWorldPixel,
  mapPixelSize,
  mapViewport,
  tileRange,
  worldPixelToLngLat,
} from "../map-projection";

const ORIGIN: [number, number] = [139.7499, 35.6901];
const ORIGIN_STOP: [number, number] = [139.7532, 35.6941];

/** 緯度`latitude`で、東西`meters`メートル離れた点。 */
function eastOf(point: [number, number], meters: number): [number, number] {
  const degrees = meters / (111_320 * Math.cos((point[1] * Math.PI) / 180));
  return [point[0] + degrees, point[1]];
}

/** 2ページ目の地図の枠（pt）。 */
const MAP_FRAME = { width: 547.28, height: 331.385 };
const MAP_PIXELS = mapPixelSize(MAP_FRAME);

/** 地図を1枚だけ置くときの枠（pt）。 */
const SINGLE_FRAME = { width: 547.28, height: 734.33 };
const SINGLE_PIXELS = mapPixelSize(SINGLE_FRAME);

/** 緯度`latitude`でズーム`zoom`の1画素が写す距離（メートル）。 */
function metersPerPixel(latitude: number, zoom: number): number {
  return (156543.03392 * Math.cos((latitude * Math.PI) / 180)) / 2 ** zoom;
}

/** 枠の短い辺が、配信元の上限のズームで写す距離（メートル）。 */
function spanAtTileLimit(shortSidePixels: number, latitude: number): number {
  return shortSidePixels * metersPerPixel(latitude, TILE_MAX_ZOOM);
}

describe("lngLatToWorldPixel", () => {
  it("経度0、緯度0はズーム0の世界画素の中央になる", () => {
    expect(lngLatToWorldPixel([0, 0], 0)).toEqual([128, 128]);
  });

  it("ズームを1上げると画素が倍になる", () => {
    const atZero = lngLatToWorldPixel(ORIGIN, 16);
    const atOne = lngLatToWorldPixel(ORIGIN, 17);

    expect(atOne[0]).toBeCloseTo(atZero[0] * 2, 6);
    expect(atOne[1]).toBeCloseTo(atZero[1] * 2, 6);
  });
});

describe("worldPixelToLngLat", () => {
  it("画素から緯度経度へ戻すと元の値になる", () => {
    for (const zoom of [12, 16, 18]) {
      const pixel = lngLatToWorldPixel(ORIGIN, zoom);
      const [longitude, latitude] = worldPixelToLngLat(pixel, zoom);

      expect(longitude).toBeCloseTo(ORIGIN[0], 6);
      expect(latitude).toBeCloseTo(ORIGIN[1], 6);
    }
  });
});

describe("chooseZoom", () => {
  it("2枚の枠で、ズームが配信元の上限の1段上を越えない", () => {
    const viewport = mapViewport([ORIGIN, ORIGIN_STOP], {
      width: MAP_PIXELS.width,
      height: MAP_PIXELS.height,
    });
    const single = mapViewport([ORIGIN], {
      width: MAP_PIXELS.width,
      height: MAP_PIXELS.height,
    });

    expect(viewport.zoom).toBeLessThanOrEqual(MAX_DISPLAY_ZOOM);
    expect(single.zoom).toBeLessThanOrEqual(MAX_DISPLAY_ZOOM);
  });

  it("10メートルしか離れていない2地点では、ズーム20で止まる", () => {
    const points: [number, number][] = [ORIGIN, eastOf(ORIGIN, 10)];

    expect(chooseZoom(points, MAP_PIXELS.width, MAP_PIXELS.height)).toBe(
      MAX_DISPLAY_ZOOM,
    );
    expect(MAX_DISPLAY_ZOOM).toBe(TILE_MAX_ZOOM + 1);
  });

  it("地点の広がりが枠の9割を占めるまで寄せる", () => {
    const points: [number, number][] = [ORIGIN, eastOf(ORIGIN, 400)];
    const viewport = mapViewport(points, {
      width: MAP_PIXELS.width,
      height: MAP_PIXELS.height,
    });
    const pixels = points.map((point) => lngLatToWorldPixel(point, viewport.zoom));
    const spanX =
      Math.max(...pixels.map(([x]) => x)) - Math.min(...pixels.map(([x]) => x));
    const spanY =
      Math.max(...pixels.map(([, y]) => y)) - Math.min(...pixels.map(([, y]) => y));
    const ratio = Math.max(
      spanX / viewport.width,
      spanY / viewport.height,
    );

    expect(ratio).toBeGreaterThan(0.9 - 0.001);
    expect(ratio).toBeLessThanOrEqual(0.9 + 0.001);
  });

  it("1点だけでも、ズームは配信元の上限の1段上で止まる", () => {
    const viewport = mapViewport([ORIGIN], {
      width: SINGLE_PIXELS.width,
      height: SINGLE_PIXELS.height,
    });

    expect(viewport.zoom).toBe(MAX_DISPLAY_ZOOM);
  });

  it("100メートル離れた2地点では、ズーム19を越える", () => {
    const points: [number, number][] = [ORIGIN, eastOf(ORIGIN, 100)];

    expect(chooseZoom(points, MAP_PIXELS.width, MAP_PIXELS.height)).toBeGreaterThan(
      TILE_MAX_ZOOM,
    );
  });

  it("離れた2地点ではズームを下げる", () => {
    const far: [number, number][] = [[139.7499, 35.6901], [139.86, 35.78]];
    expect(chooseZoom(far, 1536, 700)).toBeLessThan(TILE_MAX_ZOOM);
  });

  it("ズームの下限を下回らない", () => {
    const veryFar: [number, number][] = [[139.0, 35.0], [141.0, 37.0]];
    expect(chooseZoom(veryFar, 400, 400)).toBeGreaterThanOrEqual(MIN_ZOOM);
  });
});

describe("mapViewport", () => {
  it("2地点を中心に、指定した画素数の枠を返す", () => {
    const viewport = mapViewport([ORIGIN, ORIGIN_STOP], {
      width: MAP_PIXELS.width,
      height: MAP_PIXELS.height,
    });

    expect(viewport.width).toBe(MAP_PIXELS.width);
    expect(viewport.height).toBe(MAP_PIXELS.height);
    expect(viewport.left).toBeCloseTo(
      viewport.centerX - MAP_PIXELS.width / 2,
      6,
    );
    expect(viewport.top).toBeCloseTo(
      viewport.centerY - MAP_PIXELS.height / 2,
      6,
    );
  });

  it("枠の内側に、与えた地点のすべてが入る", () => {
    const viewport = mapViewport([ORIGIN, ORIGIN_STOP], {
      width: 1536,
      height: 700,
    });
    for (const point of [ORIGIN, ORIGIN_STOP]) {
      const pixel = lngLatToWorldPixel(point, viewport.zoom);
      expect(pixel[0]).toBeGreaterThanOrEqual(viewport.left);
      expect(pixel[0]).toBeLessThanOrEqual(viewport.left + viewport.width);
      expect(pixel[1]).toBeGreaterThanOrEqual(viewport.top);
      expect(pixel[1]).toBeLessThanOrEqual(viewport.top + viewport.height);
    }
  });

  it("折れ線が地点の外へ張り出しても、折れ線の全体が枠に入る", () => {
    const path: [number, number][] = [
      [139.7401, 35.6801],
      [139.7601, 35.7001],
    ];
    const viewport = mapViewport([ORIGIN, ORIGIN_STOP, ...path], {
      width: 1024,
      height: 640,
    });
    for (const point of path) {
      const pixel = lngLatToWorldPixel(point, viewport.zoom);
      expect(pixel[0]).toBeGreaterThanOrEqual(viewport.left);
      expect(pixel[0]).toBeLessThanOrEqual(viewport.left + viewport.width);
      expect(pixel[1]).toBeGreaterThanOrEqual(viewport.top);
      expect(pixel[1]).toBeLessThanOrEqual(viewport.top + viewport.height);
    }
  });

  it("1点に縮んだ地点では、短い辺がズーム19で写す距離を下回ってよい", () => {
    const viewport = mapViewport([ORIGIN], { width: 1024, height: 640 });
    const floorSpan = spanAtTileLimit(640, ORIGIN[1]);
    const shown = viewport.height * metersPerPixel(ORIGIN[1], viewport.zoom);

    expect(shown).toBeLessThan(floorSpan);
    expect(viewport.zoom).toBe(MAX_DISPLAY_ZOOM);
  });

  it("地点が離れているほど、枠に収まる範囲まで縮める", () => {
    const near = mapViewport([ORIGIN, ORIGIN_STOP], { width: 1536, height: 1000 });
    const far = mapViewport(
      [ORIGIN, [139.80, 35.72] as [number, number]],
      { width: 1536, height: 1000 },
    );

    expect(far.zoom).toBeLessThan(near.zoom);
  });

  it("地点が空でも例外にならない", () => {
    const viewport = mapViewport([], { width: 512, height: 320 });
    expect(viewport.width).toBe(512);
    expect(Number.isFinite(viewport.centerX)).toBe(true);
  });

  it("名前の外接矩形を渡しても、地点だけの計算結果を変えない", () => {
    const points: [number, number][] = [ORIGIN, ORIGIN_STOP];
    const size = { width: 1536, height: 700 };
    const without = mapViewport(points, size);
    const withEmpty = mapViewport(points, size, { extents: [] });

    expect(withEmpty).toEqual(without);
  });

  it("名前の外接矩形を含めた広がりを枠の9割に収め、その中央を地図の中央にする", () => {
    const points: [number, number][] = [ORIGIN, ORIGIN_STOP];
    const size = { width: 1536, height: 700 };
    const box = { left: -120, right: 120, top: -28, bottom: 120 };
    const viewport = mapViewport(points, size, {
      extents: [{ point: ORIGIN, box }],
    });
    const pixels = [...points, ORIGIN].map((point) =>
      lngLatToWorldPixel(point, viewport.zoom),
    );
    const originPixels = lngLatToWorldPixel(ORIGIN, viewport.zoom);
    const minX = Math.min(
      ...pixels.map(([x]) => x),
      originPixels[0] + box.left,
    );
    const maxX = Math.max(
      ...pixels.map(([x]) => x),
      originPixels[0] + box.right,
    );
    const minY = Math.min(
      ...pixels.map(([, y]) => y),
      originPixels[1] + box.top,
    );
    const maxY = Math.max(
      ...pixels.map(([, y]) => y),
      originPixels[1] + box.bottom,
    );
    const ratio = Math.max(
      (maxX - minX) / viewport.width,
      (maxY - minY) / viewport.height,
    );

    expect(ratio).toBeGreaterThan(0.9 - 0.001);
    expect(ratio).toBeLessThanOrEqual(0.9 + 0.001);
    expect(viewport.centerX).toBeCloseTo((minX + maxX) / 2, 4);
    expect(viewport.centerY).toBeCloseTo((minY + maxY) / 2, 4);
  });

  it("地図の端の近くにある名前も、枠の内側に収める", () => {
    const points: [number, number][] = [ORIGIN, ORIGIN_STOP];
    const size = { width: 1536, height: 700 };
    const box = { left: -150, right: 150, top: -28, bottom: 110 };
    const viewport = mapViewport(points, size, {
      extents: [{ point: ORIGIN, box }],
    });
    const [x, y] = lngLatToWorldPixel(ORIGIN, viewport.zoom);

    expect(x + box.left - viewport.left).toBeGreaterThanOrEqual(0);
    expect(x + box.right - viewport.left).toBeLessThanOrEqual(viewport.width);
    expect(y + box.top - viewport.top).toBeGreaterThanOrEqual(0);
    expect(y + box.bottom - viewport.top).toBeLessThanOrEqual(viewport.height);
  });

  it("名前の外接矩形があると、拡大率を下げる", () => {
    const points: [number, number][] = [ORIGIN, ORIGIN_STOP];
    const size = { width: 1536, height: 700 };
    const without = mapViewport(points, size);
    const withExtent = mapViewport(points, size, {
      extents: [
        { point: ORIGIN, box: { left: -150, right: 150, top: -28, bottom: 110 } },
      ],
    });

    expect(withExtent.zoom).toBeLessThan(without.zoom);
  });
});

describe("tileRange", () => {
  it("枠を覆うタイルの範囲を返す", () => {
    const viewport = mapViewport([ORIGIN, ORIGIN_STOP], {
      width: 1024,
      height: 640,
    });
    const range = tileRange(viewport);

    expect(range.x0).toBeLessThanOrEqual(range.x1);
    expect(range.y0).toBeLessThanOrEqual(range.y1);
    expect(range.count).toBe(
      (range.x1 - range.x0 + 1) * (range.y1 - range.y0 + 1),
    );
  });

  it("世界の端を越えてタイル座標を要求しない", () => {
    const viewport = mapViewport([[-179.9999, 85]], { width: 1024, height: 640 });
    const range = tileRange(viewport);
    const maxIndex = 2 ** viewport.zoom;

    expect(range.x0).toBeGreaterThanOrEqual(0);
    expect(range.y0).toBeGreaterThanOrEqual(0);
    expect(range.x1).toBeLessThan(maxIndex);
    expect(range.y1).toBeLessThan(maxIndex);
  });

  it("先読みをしない。枠を覆うのに要る枚数に収まる", () => {
    const viewport = mapViewport([ORIGIN, ORIGIN_STOP], {
      width: 1536,
      height: 700,
    });
    const range = tileRange(viewport);
    const columns = Math.ceil(1536 / 256) + 1;
    const rows = Math.ceil(700 / 256) + 1;

    expect(range.count).toBeLessThanOrEqual(columns * rows);
  });
});

describe("mapPixelSize", () => {
  it("紙面の枠の縦横比と画素の縦横比を一致させる", () => {
    const pixels = mapPixelSize(MAP_FRAME);

    expect(pixels.height / pixels.width).toBeCloseTo(
      MAP_FRAME.height / MAP_FRAME.width,
      2,
    );
    expect(pixels.width).toBe(MAP_PIXEL_WIDTH);
  });

  it("枠の幅547.28pt、高さ356.945ptでは、横1536画素・縦1002画素になる", () => {
    expect(mapPixelSize({ width: 547.28, height: 356.945 })).toEqual({
      width: 1536,
      height: 1002,
    });
  });

  it("横1536画素を下回らず、解像度を落とさない", () => {
    for (const frame of [
      { width: 547.28, height: 356.945 },
      { width: 400, height: 400 },
      { width: 547.28, height: 700 },
    ]) {
      expect(mapPixelSize(frame).width).toBe(MAP_PIXEL_WIDTH);
    }
  });

  it("同じ距離を東西と南北に測ると、紙面の長さが同じになる", () => {
    const pixels = mapPixelSize(MAP_FRAME);
    const metersPerPixel = 156543.03392 * Math.cos((ORIGIN[1] * Math.PI) / 180);
    const metersPerPtEastWest = (metersPerPixel / pixels.width) * MAP_FRAME.width;
    const metersPerPtNorthSouth =
      (metersPerPixel / pixels.height) * MAP_FRAME.height;

    expect(metersPerPtNorthSouth / metersPerPtEastWest).toBeCloseTo(1, 3);
  });

  it("枠の高さが0でも例外にならず、正方形として扱う", () => {
    const pixels = mapPixelSize({ width: 400, height: 0 });

    expect(pixels.width).toBe(MAP_PIXEL_WIDTH);
    expect(pixels.height).toBe(MAP_PIXEL_WIDTH);
  });
});
