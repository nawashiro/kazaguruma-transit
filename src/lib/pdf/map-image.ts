import { Bus, MapPin, type IconNode } from "lucide";
import sharp from "sharp";
import type { OverlayOptions } from "sharp";

import {
  TILE_SIZE,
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

/** 地図に重ねる白の幕の濃さ。タイルの配色を紙面で淡くする。 */
const LIGHTEN_OPACITY = 0.25;

/** 画像1枚あたりのマーカーの直径。 */
const MARKER_DIAMETER = 56;

/** マーカーの中のアイコンの一辺。 */
const MARKER_ICON_SIZE = 34;

/** 実在の徒歩経路の線。 */
const LINE_WIDTH = 9;
const LINE_HALO_WIDTH = 21;

export type MapEndpointKind = "stop" | "place";

export interface MapEndpoint {
  readonly kind: MapEndpointKind;
  readonly position: LngLat;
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
  /** 始点と終点の種類。省略時は両端を地点として描く。 */
  readonly startKind?: MapEndpointKind;
  readonly endKind?: MapEndpointKind;
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Lucideの図形データをSVGの文字列にする。`lucide`の`createElement`はDOMを
 * 要求するため、サーバーでは使えない。
 */
export function renderMapIcon(
  iconNode: IconNode,
  options: { size: number; color: string; strokeWidth: number },
): string {
  const shapes = iconNode
    .map(([tag, attributes]) => {
      const rendered = Object.entries(attributes)
        .map(([name, value]) => `${name}="${escapeAttribute(String(value))}"`)
        .join(" ");
      return `<${tag} ${rendered} />`;
    })
    .join("");
  return `<g transform="translate(${-options.size / 2} ${-options.size / 2})" fill="none" stroke="${options.color}" stroke-width="${options.strokeWidth}" stroke-linecap="round" stroke-linejoin="round" width="${options.size}" height="${options.size}" viewBox="0 0 24 24">${shapes}</g>`;
}

function markerSvg(
  center: readonly [number, number],
  kind: MapEndpointKind,
): string {
  const radius = MARKER_DIAMETER / 2;
  const [x, y] = center;
  const background = kind === "stop" ? "#111111" : "#ffffff";
  const stroke = kind === "stop" ? "#111111" : "#111111";
  const strokeWidth = kind === "stop" ? 0 : 6;
  const icon = renderMapIcon(kind === "stop" ? Bus : MapPin, {
    size: MARKER_ICON_SIZE,
    color: kind === "stop" ? "#ffffff" : "#111111",
    strokeWidth: 2.4,
  });
  return `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)})">
    <circle r="${radius}" fill="${background}" stroke="${stroke}" stroke-width="${strokeWidth}"/>
    ${icon}
  </g>`;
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
  const range = tileRange(viewport);
  const columns = range.x1 - range.x0 + 1;
  const rows = range.y1 - range.y0 + 1;
  const mosaicWidth = columns * TILE_SIZE;
  const mosaicHeight = rows * TILE_SIZE;
  const parts: OverlayOptions[] = [];

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const bytes = await tiles.tile(
        viewport.zoom,
        range.x0 + column,
        range.y0 + row,
      );
      parts.push({
        input: bytes,
        left: column * TILE_SIZE,
        top: row * TILE_SIZE,
      });
    }
  }

  const mosaic = await sharp({
    create: {
      width: mosaicWidth,
      height: mosaicHeight,
      channels: 3,
      background: "#ffffff",
    },
  })
    .composite(parts)
    .png()
    .toBuffer();

  const left = Math.round(viewport.left - range.x0 * TILE_SIZE);
  const top = Math.round(viewport.top - range.y0 * TILE_SIZE);
  return sharp(mosaic)
    .extract({
      left: Math.max(0, left),
      top: Math.max(0, top),
      width: viewport.width,
      height: viewport.height,
    })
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

  const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${options.viewport.width}" height="${options.viewport.height}">
    <rect width="${options.viewport.width}" height="${options.viewport.height}" fill="#ffffff" opacity="${LIGHTEN_OPACITY}"/>
    ${
      pathPoints.length === 0
        ? ""
        : polylineSvg(pathPoints, { color: "#ffffff", width: LINE_HALO_WIDTH }) +
          polylineSvg(pathPoints, { color: "#111111", width: LINE_WIDTH })
    }
    ${markerSvg(endPoint, options.endKind ?? "place")}
    ${markerSvg(startPoint, options.startKind ?? "place")}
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
  readonly startKind?: MapEndpointKind;
  readonly endKind?: MapEndpointKind;
}): Promise<Buffer> {
  const viewport = mapViewport(options.points, options.size);
  return renderPrintMap({
    viewport,
    path: options.path,
    start: options.start,
    end: options.end,
    tiles: options.tiles,
    startKind: options.startKind,
    endKind: options.endKind,
  });
}
