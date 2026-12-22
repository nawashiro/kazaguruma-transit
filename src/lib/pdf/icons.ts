/**
 * 地図のマーカーと、2ページ目の見出しに置く同じ形の印。
 *
 * Lucideの図形データは24×24の座標で与えられる。SVGへは`<g>`の
 * `translate`と`scale`で写し、pdfkitへは`translate`と`scale`を
 * そのまま使う。`<g>`は`viewBox`を受け付けないため、倍率は必ず
 * `scale`で与える。与えないと図形が24単位のまま置かれ、円の中で
 * 左上へ寄る。
 *
 * 番号の印は、白い丸に黒い縁と黒い数字を置く。数字の輪郭は`step-marks`が
 * 紙面の書体から作る。種類のマーカーと同じ24×24の箱に入るため、
 * 写し方は共通にする。
 */

import { Accessibility, Bus, MapPin, Toilet, type IconNode } from "lucide";

export type MapEndpointKind = "stop" | "place";

/** 図形が描かれる座標系の一辺。 */
export const ICON_VIEWBOX = 24;

/** 地図の画像に置くマーカーの直径（画素）。 */
export const MARKER_DIAMETER = 56;

/** マーカーの中のアイコンの一辺（画素）。円の内側に収まる大きさ。 */
export const MARKER_ICON_SIZE = 40;

/** 見出しに置く印の直径（pt）。本文の行の高さに収める。 */
export const HEADING_MARKER_SIZE = 14;

/** 見出しの印の右に空ける間隔（pt）。 */
export const HEADING_MARKER_GAP = 4;

/**
 * 見出しの文字列のうち、印に置き換わる文字。折り返しと行の高さの計算を
 * 本文と同じ道に通すため、印を1文字として扱う。
 */
export const GLYPH_PLACEHOLDER = "\uFFFC";

/** 見出しの印が占める幅（pt）。 */
export const HEADING_GLYPH_WIDTH = HEADING_MARKER_SIZE + HEADING_MARKER_GAP;

/** 丸の地の色。番号も種類のマーカーも同じ黒を使う。 */
const MARKER_INK = "#111111";

export function iconFor(kind: MapEndpointKind): IconNode {
  return kind === "stop" ? Bus : MapPin;
}

export function toiletIconFor(accessible: boolean): IconNode {
  return accessible ? Accessibility : Toilet;
}

/**
 * トイレの記号1つ分のSVG。白地に黒の縁の角丸四角に、便器または車いすの
 * 絵を置く。経路の地点の丸と形で見分けられるようにする。
 */
export function toiletMarkerSvg(
  center: readonly [number, number],
  accessible: boolean,
  size: number,
  iconSize: number,
): string {
  const [x, y] = center;
  const half = size / 2;
  const corner = size * 0.18;
  const strokeWidth = (size * 0.11).toFixed(2);
  const icon = iconSvg(toiletIconFor(accessible), {
    size: iconSize,
    color: MARKER_INK,
    strokeWidth: 2.4,
  });
  return `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)})">
    <rect x="${-half}" y="${-half}" width="${size}" height="${size}" rx="${corner.toFixed(2)}" ry="${corner.toFixed(2)}" fill="#ffffff" stroke="${MARKER_INK}" stroke-width="${strokeWidth}"/>
    ${icon}
  </g>`;
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * 図形データをSVGにする。`size`の正方形の中央に、24単位の図形を
 * 拡大して置く。
 */
export function iconSvg(
  iconNode: IconNode,
  options: { size: number; color: string; strokeWidth: number },
): string {
  const scale = options.size / ICON_VIEWBOX;
  const shapes = iconNode
    .map(([tag, attributes]) => {
      const rendered = Object.entries(attributes)
        .map(([name, value]) => `${name}="${escapeAttribute(String(value))}"`)
        .join(" ");
      return `<${tag} ${rendered} />`;
    })
    .join("");
  return `<g transform="translate(${-options.size / 2} ${-options.size / 2}) scale(${scale})" fill="none" stroke="${options.color}" stroke-width="${options.strokeWidth / scale}" stroke-linecap="round" stroke-linejoin="round">${shapes}</g>`;
}

/**
 * 地図のマーカー1つ分のSVG。停留所は黒地に白、地点は白地に黒。
 */
export function markerGlyphSvg(
  center: readonly [number, number],
  kind: MapEndpointKind,
  diameter: number,
  iconSize: number,
): string {
  const [x, y] = center;
  const radius = diameter / 2;
  const isStop = kind === "stop";
  const background = isStop ? MARKER_INK : "#ffffff";
  const strokeWidth = isStop ? 0 : diameter * 0.11;
  const icon = iconSvg(iconFor(kind), {
    size: iconSize,
    color: isStop ? "#ffffff" : MARKER_INK,
    strokeWidth: 2.4,
  });
  return `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)})">
    <circle r="${radius}" fill="${background}" stroke="${MARKER_INK}" stroke-width="${strokeWidth}"/>
    ${icon}
  </g>`;
}

/**
 * 番号のマーカー1つ分のSVG。白い丸に黒い縁と黒い数字を置く。`path`は
 * `stepMarkPath`が返す、24×24の箱に収めた数字の輪郭。
 */
export function stepMarkerSvg(
  center: readonly [number, number],
  path: string,
  diameter: number,
  digitSize: number,
): string {
  const [x, y] = center;
  const scale = digitSize / ICON_VIEWBOX;
  return `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)})">
    <circle r="${diameter / 2}" fill="#ffffff" stroke="${MARKER_INK}" stroke-width="${(diameter * 0.11).toFixed(2)}"/>
    <g transform="translate(${-digitSize / 2} ${-digitSize / 2}) scale(${scale})" fill="${MARKER_INK}">
      <path d="${escapeAttribute(path)}"/>
    </g>
  </g>`;
}


/**
 * pdfkitに図形を描く。`x`と`y`は図形の中心。図形の座標は24単位なので、
 * 一辺`size`へ収まるよう倍率を掛け、線幅は倍率で割って見た目の太さを保つ。
 */
export function drawIcon(
  doc: PDFKit.PDFDocument,
  iconNode: IconNode,
  options: {
    x: number;
    y: number;
    size: number;
    color: string;
    strokeWidth: number;
  },
): void {
  const scale = options.size / ICON_VIEWBOX;
  doc.save();
  doc.translate(options.x - options.size / 2, options.y - options.size / 2);
  doc.scale(scale);
  doc
    .lineWidth(options.strokeWidth)
    .lineCap("round")
    .lineJoin("round")
    .strokeColor(options.color)
    .fillColor(options.color);
  for (const [tag, attributes] of iconNode) {
    if (tag === "path") {
      doc.path(String(attributes.d));
      doc.stroke();
      continue;
    }
    if (tag === "circle") {
      doc
        .circle(
          Number(attributes.cx),
          Number(attributes.cy),
          Number(attributes.r),
        )
        .stroke();
      continue;
    }
    if (tag === "line") {
      doc
        .moveTo(Number(attributes.x1), Number(attributes.y1))
        .lineTo(Number(attributes.x2), Number(attributes.y2))
        .stroke();
      continue;
    }
    if (tag === "rect") {
      doc
        .rect(
          Number(attributes.x),
          Number(attributes.y),
          Number(attributes.width),
          Number(attributes.height),
        )
        .stroke();
      continue;
    }
    if (tag === "polyline" || tag === "polygon") {
      const points = String(attributes.points)
        .trim()
        .split(/\s+/u)
        .map((pair) => pair.split(",").map(Number));
      const [first, ...rest] = points;
      doc.moveTo(first[0], first[1]);
      for (const [x, y] of rest) {
        doc.lineTo(x, y);
      }
      if (tag === "polygon") {
        doc.closePath();
      }
      doc.stroke();
    }
  }
  doc.restore();
}

/**
 * 地図と同じ見た目の印を、紙面の座標に置く。見出しの中で地名の前に置き、
 * 地図のマーカーとの対応を示す。
 */
export function drawMarkerGlyph(
  doc: PDFKit.PDFDocument,
  kind: MapEndpointKind,
  options: { x: number; y: number; size: number },
): void {
  const radius = options.size / 2;
  const isStop = kind === "stop";
  doc.save();
  if (isStop) {
    doc.circle(options.x, options.y, radius).fillColor(MARKER_INK).fill();
  } else {
    doc
      .circle(options.x, options.y, radius)
      .lineWidth(options.size * 0.11)
      .fillColor("#ffffff")
      .strokeColor(MARKER_INK)
      .fillAndStroke();
  }
  doc.restore();
  drawIcon(doc, iconFor(kind), {
    x: options.x,
    y: options.y,
    size: options.size * 0.62,
    color: isStop ? "#ffffff" : MARKER_INK,
    strokeWidth: 2.4,
  });
}

/**
 * トイレの記号を紙面の座標に置く。白地に黒の縁の角丸四角に、便器または
 * 車いすの絵を黒で置く。地図のトイレの記号と同じ形にする。
 */
export function drawToiletGlyph(
  doc: PDFKit.PDFDocument,
  accessible: boolean,
  options: { x: number; y: number; size: number },
): void {
  const half = options.size / 2;
  doc.save();
  doc
    .roundedRect(
      options.x - half,
      options.y - half,
      options.size,
      options.size,
      options.size * 0.18,
    )
    .lineWidth(options.size * 0.11)
    .fillColor("#ffffff")
    .strokeColor(MARKER_INK)
    .fillAndStroke();
  doc.restore();
  drawIcon(doc, toiletIconFor(accessible), {
    x: options.x,
    y: options.y,
    size: options.size * 0.62,
    color: MARKER_INK,
    strokeWidth: 2.4,
  });
}

/**
 * 番号の印を紙面の座標に置く。白い丸に黒い縁を付け、その上に黒で数字の
 * 輪郭を塗る。`path`は`stepMarkPath`が返す、24×24の箱に収めた数字の輪郭。
 */
export function drawStepMark(
  doc: PDFKit.PDFDocument,
  path: string,
  options: { x: number; y: number; size: number },
): void {
  const scale = options.size / ICON_VIEWBOX;
  doc.save();
  doc
    .circle(options.x, options.y, options.size / 2)
    .lineWidth(options.size * 0.11)
    .fillColor("#ffffff")
    .strokeColor(MARKER_INK)
    .fillAndStroke();
  doc.translate(options.x - options.size / 2, options.y - options.size / 2);
  doc.scale(scale);
  doc.path(path).fillColor(MARKER_INK).fill();
  doc.restore();
}
