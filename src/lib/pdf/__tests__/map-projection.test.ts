/** @jest-environment node */

import {
  DEFAULT_MAP_HEIGHT,
  DEFAULT_MAP_WIDTH,
  MAX_ZOOM,
  MIN_ZOOM,
  chooseZoom,
  lngLatToWorldPixel,
  mapViewport,
  tileRange,
  worldPixelToLngLat,
} from "../map-projection";

const ORIGIN: [number, number] = [139.7499, 35.6901];
const ORIGIN_STOP: [number, number] = [139.7532, 35.6941];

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
  it("近い2地点でも、200メートルを下回る縮尺まで寄らない", () => {
    const viewport = mapViewport([ORIGIN, ORIGIN_STOP], {
      width: DEFAULT_MAP_WIDTH,
      height: DEFAULT_MAP_HEIGHT,
    });
    const metersPerPixel =
      (156543.03392 * Math.cos((ORIGIN[1] * Math.PI) / 180)) /
      2 ** viewport.zoom;

    expect(viewport.height * metersPerPixel).toBeGreaterThanOrEqual(200);
  });

  it("より狭い地図では、200メートルを保つためにより広い範囲を写す", () => {
    const wide = chooseZoom([ORIGIN], DEFAULT_MAP_WIDTH, DEFAULT_MAP_HEIGHT);
    const narrow = chooseZoom([ORIGIN], 400, 200);

    expect(narrow).toBeLessThan(wide);
  });

  it("離れた2地点ではズームを下げる", () => {
    const far: [number, number][] = [[139.7499, 35.6901], [139.86, 35.78]];
    expect(chooseZoom(far, 1536, 700)).toBeLessThan(MAX_ZOOM);
  });

  it("ズームの下限を下回らない", () => {
    const veryFar: [number, number][] = [[139.0, 35.0], [141.0, 37.0]];
    expect(chooseZoom(veryFar, 400, 400)).toBeGreaterThanOrEqual(MIN_ZOOM);
  });
});

describe("mapViewport", () => {
  it("2地点を中心に、指定した画素数の枠を返す", () => {
    const viewport = mapViewport([ORIGIN, ORIGIN_STOP], {
      width: DEFAULT_MAP_WIDTH,
      height: DEFAULT_MAP_HEIGHT,
    });

    expect(viewport.width).toBe(DEFAULT_MAP_WIDTH);
    expect(viewport.height).toBe(DEFAULT_MAP_HEIGHT);
    expect(viewport.left).toBeCloseTo(
      viewport.centerX - DEFAULT_MAP_WIDTH / 2,
      6,
    );
    expect(viewport.top).toBeCloseTo(
      viewport.centerY - DEFAULT_MAP_HEIGHT / 2,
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

  it("1点に縮んだ地点でも、200メートル以上の広がりを保つ", () => {
    const viewport = mapViewport([ORIGIN], { width: 1024, height: 640 });
    const metersPerPixel =
      (156543.03392 * Math.cos((ORIGIN[1] * Math.PI) / 180)) /
      2 ** viewport.zoom;

    expect(viewport.width * metersPerPixel).toBeGreaterThanOrEqual(200);
    expect(viewport.height * metersPerPixel).toBeGreaterThanOrEqual(200);
  });

  it("地点が空でも例外にならない", () => {
    const viewport = mapViewport([], { width: 512, height: 320 });
    expect(viewport.width).toBe(512);
    expect(Number.isFinite(viewport.centerX)).toBe(true);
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
