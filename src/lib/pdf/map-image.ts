import sharp from "sharp";
import type { OverlayOptions } from "sharp";
import type * as fontkit from "fontkit";

import {
  MARKER_DIAMETER,
  MARKER_ICON_SIZE,
  markerGlyphSvg,
  stepMarkerSvg,
  toiletMarkerSvg,
  type MapEndpointKind,
} from "./icons";
import { printedToiletNameSvg } from "./printed-toilet-labels";

import {
  TILE_SIZE,
  TILE_MAX_ZOOM,
  mapViewport,
  tileRange,
  projectToViewport,
  type LngLat,
  type MapViewport,
} from "./map-projection";

/**
 * 印刷地図の画像を作る。タイルを貼り、徒歩の折れ線と地点のマーカーを重ね、
 * 最後に1チャンネルのグレースケールへ落とす。1チャンネルにするのは、
 * PDFに色相の情報を残さないため。`sharp`の`grayscale()`だけでは4
 * チャンネルのままなので、`flatten()`と`toColourspace("b-w")`を通す。
 */

export const PRINT_MAP_ATTRIBUTION =
  "© OpenStreetMap contributors · ODbL-1.0";

/** 実在の徒歩経路の線。 */
const LINE_WIDTH = 9;
const LINE_HALO_WIDTH = 21;

export type { MapEndpointKind };

/**
 * 地図の端に置く印。地点の種類を形で示すか、行く順番の番号で示すかを選ぶ。
 * 番号の`path`は`stepMarkPath`が返す数字の輪郭。地図の描画が書体を持たない
 * ため、輪郭は呼び出し側が作って渡す。
 */
export type MapMark =
  | { readonly kind: MapEndpointKind }
  | { readonly step: number; readonly path: string };

/** トイレの記号。経路の地点ではないため、番号を持たない。 */
export interface MapToiletMark {
  readonly position: LngLat;
  readonly accessible: boolean;
  readonly name: string | null;
}

export interface TileSource {
  tile(zoom: number, x: number, y: number): Promise<Buffer>;
}

export interface RenderPrintMapOptions {
  readonly viewport: MapViewport;
  /** 徒歩ネットワークから得た折れ線。2点に満たないときは線を引かない。 */
  readonly path: readonly LngLat[];
  readonly start: LngLat;
  readonly end: LngLat;
  readonly tiles: TileSource;
  /** 始点と終点の印。省略時は両端を地点として描く。 */
  readonly startMark?: MapMark;
  readonly endMark?: MapMark;
  /** 徒歩圏内のトイレ。経路の地点のマーカーより下に描く。 */
  readonly toilets?: readonly MapToiletMark[];
  /** トイレの名前を描く組版書体。名前のあるトイレを描くときに必要。 */
  readonly toiletNameFont?: fontkit.Font;
}

function markSvg(center: readonly [number, number], mark: MapMark): string {
  return "kind" in mark
    ? markerGlyphSvg(center, mark.kind, MARKER_DIAMETER, MARKER_ICON_SIZE)
    : stepMarkerSvg(center, mark.path, MARKER_DIAMETER, MARKER_ICON_SIZE);
}

function polylineSvg(
  points: readonly [number, number][],
  options: { color: string; width: number },
): string {
  const value = points
    .map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`)
    .join(" ");
  return `<polyline points="${value}" fill="none" stroke="${options.color}" stroke-width="${options.width}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

/**
 * 地図の枠に写るタイルを貼り合わせる。1枚でも取得できなければ例外を投げ、
 * 地図の欠けたPDFを組み立てさせない。
 */
async function stitchTiles(
  viewport: MapViewport,
  tiles: TileSource,
): Promise<Buffer> {
  const tileZoom = Math.min(Math.ceil(viewport.zoom), TILE_MAX_ZOOM);
  const scale = 2 ** (viewport.zoom - tileZoom);
  const range = tileRange({
    ...viewport,
    zoom: tileZoom,
    left: viewport.left / scale,
    top: viewport.top / scale,
    width: viewport.width / scale,
    height: viewport.height / scale,
  });
  const columns = range.x1 - range.x0 + 1;
  const rows = range.y1 - range.y0 + 1;
  const parts: OverlayOptions[] = [];

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      parts.push({
        input: await tiles.tile(
          tileZoom,
          range.x0 + column,
          range.y0 + row,
        ),
        left: column * TILE_SIZE,
        top: row * TILE_SIZE,
      });
    }
  }

  const mosaic = await sharp({
    create: {
      width: columns * TILE_SIZE,
      height: rows * TILE_SIZE,
      channels: 3,
      background: "#ffffff",
    },
  })
    .composite(parts)
    .png()
    .toBuffer();

  const mosaicWidth = columns * TILE_SIZE;
  const mosaicHeight = rows * TILE_SIZE;
  const windowWidth = Math.min(Math.ceil(viewport.width / scale), mosaicWidth);
  const windowHeight = Math.min(Math.ceil(viewport.height / scale), mosaicHeight);
  const left = Math.max(
    0,
    Math.min(
      mosaicWidth - windowWidth,
      Math.round(viewport.left / scale - range.x0 * TILE_SIZE),
    ),
  );
  const top = Math.max(
    0,
    Math.min(
      mosaicHeight - windowHeight,
      Math.round(viewport.top / scale - range.y0 * TILE_SIZE),
    ),
  );
  const extracted = sharp(mosaic).extract({
    left,
    top,
    width: windowWidth,
    height: windowHeight,
  });
  return (scale === 1 && windowWidth === viewport.width && windowHeight === viewport.height
    ? extracted
    : extracted.resize({
        width: viewport.width,
        height: viewport.height,
        kernel: "lanczos3",
      })
  )
    .png()
    .toBuffer();
}

/** タイルを貼り、徒歩の折れ線とマーカーを重ねた1チャンネルの画像を返す。 */
export async function renderPrintMap(
  options: RenderPrintMapOptions,
): Promise<Buffer> {
  const base = await stitchTiles(options.viewport, options.tiles);
  const startPoint = projectToViewport(options.viewport, options.start);
  const endPoint = projectToViewport(options.viewport, options.end);
  const pathPoints =
    options.path.length >= 2
      ? options.path.map((point) => projectToViewport(options.viewport, point))
      : [];

  const toiletName = (toilet: MapToiletMark, point: [number, number]) => {
    if (toilet.name === null) {
      return "";
    }
    if (options.toiletNameFont === undefined) {
      throw new Error("トイレ名を描く書体がありません");
    }
    return printedToiletNameSvg(options.toiletNameFont, toilet.name, point);
  };
  const toiletIcons = (options.toilets ?? []).map((toilet) => {
    const point = projectToViewport(options.viewport, toilet.position);
    return {
      name: toiletName(toilet, point),
      marker: toiletMarkerSvg(
        point,
        toilet.accessible,
        MARKER_DIAMETER,
        MARKER_ICON_SIZE,
      ),
    };
  });
  const toiletNames = toiletIcons.map((toilet) => toilet.name);
  const toiletMarks = toiletIcons.map((toilet) => toilet.marker);
  const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${options.viewport.width}" height="${options.viewport.height}">
    ${
      pathPoints.length === 0
        ? ""
        : polylineSvg(pathPoints, { color: "#ffffff", width: LINE_HALO_WIDTH }) +
          polylineSvg(pathPoints, { color: "#111111", width: LINE_WIDTH })
    }
    ${toiletNames.join("")}
    ${toiletMarks.join("")}
    ${markSvg(endPoint, options.endMark ?? { kind: "place" })}
    ${markSvg(startPoint, options.startMark ?? { kind: "place" })}
  </svg>`;

  return sharp(base)
    .composite([{ input: Buffer.from(overlay) }])
    .flatten({ background: "#ffffff" })
    .removeAlpha()
    .toColourspace("b-w")
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** 地点の一覧から枠を決めて地図を描く。 */
export async function drawPrintMap(options: {
  readonly points: readonly LngLat[];
  readonly path: readonly LngLat[];
  readonly start: LngLat;
  readonly end: LngLat;
  readonly tiles: TileSource;
  readonly size: { width: number; height: number };
  readonly startMark?: MapMark;
  readonly endMark?: MapMark;
}): Promise<Buffer> {
  const viewport = mapViewport(options.points, options.size);
  return renderPrintMap({
    viewport,
    path: options.path,
    start: options.start,
    end: options.end,
    tiles: options.tiles,
    startMark: options.startMark,
    endMark: options.endMark,
  });
}
