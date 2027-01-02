import type * as fontkit from "fontkit";

import { assertGlyph } from "./font-set";
import { MARKER_DIAMETER } from "./icons";
import { breakLines } from "./line-break";
import type { LngLat, MapContentExtent } from "./map-projection";

export const PRINTED_TOILET_NAME_SIZE = 22;
export const PRINTED_TOILET_NAME_LINE_HEIGHT = PRINTED_TOILET_NAME_SIZE * 1.3;
export const PRINTED_TOILET_NAME_GAP = 6;
export const PRINTED_TOILET_NAME_MAX_WIDTH = 240;
export const PRINTED_TOILET_NAME_HALO_WIDTH = 4;

const INK = "#111111";
const HALO = "#ffffff";

export interface PrintedToiletNameLayout {
  readonly lines: readonly string[];
  readonly width: number;
  readonly height: number;
}

export interface PrintedToiletNameExtent {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

function formatNumber(value: number): string {
  return Number(value.toFixed(2)).toString();
}

function advanceWidth(font: fontkit.Font, character: string): number {
  assertGlyph(font, character);
  return (
    (font.layout(character).advanceWidth / font.unitsPerEm) *
    PRINTED_TOILET_NAME_SIZE
  );
}

export function layoutPrintedToiletName(
  font: fontkit.Font,
  name: string,
): PrintedToiletNameLayout | null {
  if (name.length === 0) {
    return null;
  }
  const units = [...name].map((character) => ({
    text: character,
    width: advanceWidth(font, character),
  }));
  const wrapped = breakLines(units, PRINTED_TOILET_NAME_MAX_WIDTH);
  if (wrapped.length === 0) {
    return null;
  }
  const lines = wrapped.map((line) =>
    line.map((unit) => unit.text).join(""),
  );
  const width = Math.max(
    ...wrapped.map((line) =>
      line.reduce((total, unit) => total + unit.width, 0),
    ),
  );
  return {
    lines,
    width,
    height: lines.length * PRINTED_TOILET_NAME_LINE_HEIGHT,
  };
}

export function printedToiletNameExtent(
  layout: PrintedToiletNameLayout,
): PrintedToiletNameExtent {
  const halfWidth = Math.max(MARKER_DIAMETER / 2, layout.width / 2);
  return {
    left: -halfWidth,
    right: halfWidth,
    top: -MARKER_DIAMETER / 2,
    bottom:
      MARKER_DIAMETER / 2 +
      PRINTED_TOILET_NAME_GAP +
      layout.height,
  };
}

export function printedToiletLabelExtents(
  toilets: readonly {
    readonly position: LngLat;
    readonly name: string | null;
  }[],
  font: fontkit.Font,
): MapContentExtent[] {
  const extents: MapContentExtent[] = [];
  for (const toilet of toilets) {
    if (toilet.name === null) {
      continue;
    }
    const layout = layoutPrintedToiletName(font, toilet.name);
    if (layout === null) {
      continue;
    }
    extents.push({
      point: toilet.position,
      box: printedToiletNameExtent(layout),
    });
  }
  return extents;
}

function linePath(
  font: fontkit.Font,
  line: string,
): { readonly data: string; readonly width: number } {
  const scale = PRINTED_TOILET_NAME_SIZE / font.unitsPerEm;
  const glyphs = font.layout(line).glyphs;
  const width =
    glyphs.reduce((total, glyph) => total + glyph.advanceWidth, 0) * scale;
  const parts: string[] = [];
  let offsetX = 0;
  for (const glyph of glyphs) {
    const x = (value: number) =>
      formatNumber((offsetX + value) * scale - width / 2);
    const y = (value: number) => formatNumber(-value * scale);
    for (const command of glyph.path.commands) {
      switch (command.command) {
        case "moveTo":
          parts.push(`M${x(command.args[0])} ${y(command.args[1])}`);
          break;
        case "lineTo":
          parts.push(`L${x(command.args[0])} ${y(command.args[1])}`);
          break;
        case "quadraticCurveTo":
          parts.push(
            `Q${x(command.args[0])} ${y(command.args[1])} ${x(command.args[2])} ${y(command.args[3])}`,
          );
          break;
        case "bezierCurveTo":
          parts.push(
            `C${x(command.args[0])} ${y(command.args[1])} ${x(command.args[2])} ${y(command.args[3])} ${x(command.args[4])} ${y(command.args[5])}`,
          );
          break;
        case "closePath":
          parts.push("Z");
          break;
      }
    }
    offsetX += glyph.advanceWidth;
  }
  return { data: parts.join(""), width };
}

export function printedToiletNameSvg(
  font: fontkit.Font,
  name: string,
  center: readonly [number, number],
): string {
  const layout = layoutPrintedToiletName(font, name);
  if (layout === null) {
    return "";
  }
  const [x, y] = center;
  const ascent = (font.ascent / font.unitsPerEm) * PRINTED_TOILET_NAME_SIZE;
  const top = y + MARKER_DIAMETER / 2 + PRINTED_TOILET_NAME_GAP;
  return layout.lines
    .map((line, index) => {
      const path = linePath(font, line);
      const baseline =
        top + index * PRINTED_TOILET_NAME_LINE_HEIGHT + ascent;
      return `<g transform="translate(${formatNumber(x)} ${formatNumber(baseline)})">
        <path d="${path.data}" fill="${HALO}" stroke="${HALO}" stroke-width="${PRINTED_TOILET_NAME_HALO_WIDTH}" stroke-linejoin="round" stroke-linecap="round"/>
        <path d="${path.data}" fill="${INK}"/>
      </g>`;
    })
    .join("");
}
