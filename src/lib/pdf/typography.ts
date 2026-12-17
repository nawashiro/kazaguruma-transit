/**
 * 紙面の文字組み。禁則の折り返し、ルビの帯、警告の枠を、経路検索の紙面と
 * 場所のアクセス紙面で共有する。文字の幅は書体から測り、折り返しの幅と
 * 組む位置は呼び出し側が渡す。
 */

import type * as fontkit from "fontkit";

import { drawTextOnBaseline } from "./baseline";
import { breakLines } from "./line-break";
import {
  GLYPH_PLACEHOLDER,
  HEADING_GLYPH_WIDTH,
  HEADING_MARKER_SIZE,
  drawMarkerGlyph,
  drawStepMark,
  type MapEndpointKind,
} from "./icons";
import { stepMarkPath } from "./step-marks";
import { isRubyMarker, rubySegments } from "./ruby";
import { assertGlyph, type PrintFonts } from "./font-set";

export interface Fonts {
  readonly regular: fontkit.Font;
  readonly bold: fontkit.Font;
}

export function toFonts(loaded: PrintFonts): Fonts {
  return {
    regular: loaded.regular,
    bold: loaded.bold,
  };
}

/** 文字の幅をフォントサイズに対する比で返す。字形が無ければ例外にする。 */
export function widthFunction(font: fontkit.Font, fontSize: number) {
  return (character: string): number => {
    if (character === GLYPH_PLACEHOLDER) {
      return HEADING_GLYPH_WIDTH;
    }
    assertGlyph(font, character);
    return (font.layout(character).advanceWidth / font.unitsPerEm) * fontSize;
  };
}

/** ルビの文字の大きさの、本文に対する比。 */
const RUBY_SCALE = 0.5;

/**
 * 読みのベースラインを、本文のベースラインから何倍上げるか。1を下回ると
 * 読みの下端が本文の字面に食い込み、読みと本文がつながって見える。
 */
const RUBY_RISE = 1.08;

/** 本文の字面の上端が、ベースラインから何倍の高さにあるか。 */
export const INK_ASCENT = 0.88;

/** 読みの下端と本文の字面の上端の間に空ける隙間（pt）。 */
const RUBY_GAP = 1;

/**
 * 読みと印のための帯の高さ（pt）。段落はこの帯を上に空けてから本文を組む。
 * 空けないと、1行目の読みと印が前の段落に重なる。
 */
export function rubyHeadroom(fontSize: number): number {
  const rise = RUBY_RISE + RUBY_SCALE * INK_ASCENT - INK_ASCENT;
  return fontSize * rise + RUBY_GAP;
}

/** 段落が帯を要するか。読みか印を持つ段落だけが上を空ける。 */
function needsHeadroom(
  text: string,
  fontSize: number,
  glyphs: readonly unknown[] = [],
): number {
  const hasRuby = rubySegments(text).some(
    (segment) => segment.ruby !== undefined,
  );
  return hasRuby || glyphs.length > 0 ? rubyHeadroom(fontSize) : 0;
}

/**
 * 見出しに置く印。地点の種類を形で示すか、行く順番の番号で示すか。
 * 番号の輪郭は見出しを組むときに書体から作る。
 */
export type InlineGlyph =
  | { readonly kind: MapEndpointKind }
  | { readonly step: number };

/** 読みの文字の大きさ。本文の大きさから決める。 */
export function rubySizeOf(fontSize: number): number {
  return Math.round(fontSize * RUBY_SCALE * 10) / 10;
}

/** 文字列の幅。印の位置には印の幅を数える。 */
export function textWidth(
  font: fontkit.Font,
  fontSize: number,
  text: string,
): number {
  const width = widthFunction(font, fontSize);
  return [...text].reduce((total, character) => total + width(character), 0);
}

/** 行を組むときの、文字のまとまりと印の並び。 */
export type InlineRun =
  | { readonly kind: "text"; readonly text: string; readonly ruby?: string }
  | { readonly kind: "glyph"; readonly glyph: InlineGlyph };

/**
 * 行を、文字のまとまりと印の並びへ分ける。印は`GLYPH_PLACEHOLDER`の直後に
 * だけ置き、`glyphs`の先頭から順に使う。印を含まない区切りでは番号を
 * 取り出さない。返す並びは、行を組み直しても変わらない。
 */
export function inlineRuns(
  line: string,
  glyphs: readonly InlineGlyph[],
): InlineRun[] {
  const runs: InlineRun[] = [];
  let nextGlyph = 0;
  for (const segment of rubySegments(line)) {
    const pieces = segment.text.split(GLYPH_PLACEHOLDER);
    for (const [index, piece] of pieces.entries()) {
      if (index > 0) {
        const glyph = glyphs[nextGlyph];
        if (glyph !== undefined) {
          nextGlyph += 1;
          runs.push({ kind: "glyph", glyph });
        }
      }
      if (piece.length === 0) {
        continue;
      }
      runs.push(
        segment.ruby === undefined
          ? { kind: "text", text: piece }
          : { kind: "text", text: piece, ruby: segment.ruby },
      );
    }
  }
  return runs;
}

/**
 * 1行を組む。字はベースラインに置き、読みは字の上へ、印は行の中央へ置く。
 * 印は`GLYPH_PLACEHOLDER`の位置に、`glyphs`の順で置く。使った印の数を返す。
 * 呼び出し側は、続く行のために残りの印を渡す。
 */
export function drawInlineLine(
  doc: PDFKit.PDFDocument,
  fonts: Fonts,
  line: string,
  options: {
    x: number;
    baselineY: number;
    fontSize: number;
    bold: boolean;
    glyphs: readonly InlineGlyph[];
  },
): number {
  const font = options.bold ? fonts.bold : fonts.regular;
  const rubySize = rubySizeOf(options.fontSize);
  const write = (text: string, size: number, baselineY: number, x: number) =>
    drawTextOnBaseline(
      doc as unknown as Parameters<typeof drawTextOnBaseline>[0],
      text,
      { x, baselineY, fontSize: size },
      font,
    );
  let cursor = options.x;
  let glyphCount = 0;

  for (const run of inlineRuns(line, options.glyphs)) {
    if (run.kind === "glyph") {
      const center = {
        x: cursor + HEADING_MARKER_SIZE / 2,
        y: options.baselineY - options.fontSize * 0.34,
        size: HEADING_MARKER_SIZE,
      };
      if ("kind" in run.glyph) {
        drawMarkerGlyph(doc, run.glyph.kind, center);
      } else {
        drawStepMark(doc, stepMarkPath(font, run.glyph.step), center);
      }
      cursor += HEADING_GLYPH_WIDTH;
      glyphCount += 1;
      continue;
    }

    const pieceWidth = textWidth(font, options.fontSize, run.text);
    write(run.text, options.fontSize, options.baselineY, cursor);
    if (run.ruby !== undefined) {
      const rubyWidth = textWidth(font, rubySize, run.ruby);
      write(
        run.ruby,
        rubySize,
        options.baselineY - options.fontSize * RUBY_RISE,
        cursor + (pieceWidth - rubyWidth) / 2,
      );
    }
    cursor += pieceWidth;
  }
  return glyphCount;
}

/** 行送りの、文字の大きさに対する比。 */
export const LINE_HEIGHT = 1.7;

function measurable(
  width: (character: string) => number,
): (character: string) => number {
  return (character) => (isRubyMarker(character) ? 0 : width(character));
}

/** 段落を組むときの行と高さ。描画と測定で同じ折り返しを使う。 */
interface ParagraphLayout {
  readonly lines: readonly string[];
  readonly headroom: number;
  readonly lineHeight: number;
}

/** 最後に描く行を、省略記号を含めて幅に収まる長さへ縮める。 */
function withEllipsis(
  line: string,
  width: number,
  measure: (character: string) => number,
): string {
  const characters = [...line];
  while (
    characters.length > 0 &&
    measure(`${characters.join("")}…`) > width
  ) {
    characters.pop();
  }
  return `${characters.join("")}…`;
}

/** 行を最大行数に切り、続きがある最後の行には省略記号を付ける。 */
function clipLines(
  lines: readonly string[],
  maxLines: number | undefined,
  width: number,
  measure: (character: string) => number,
): readonly string[] {
  if (maxLines === undefined || lines.length <= maxLines) {
    return lines;
  }
  const shown = lines.slice(0, Math.max(0, Math.floor(maxLines)));
  if (shown.length === 0) {
    return shown;
  }
  shown[shown.length - 1] = withEllipsis(
    shown[shown.length - 1],
    width,
    measure,
  );
  return shown;
}

function paragraphLayout(
  fonts: Fonts,
  text: string,
  options: {
    width: number;
    fontSize: number;
    bold?: boolean;
    lineHeight?: number;
    glyphs?: readonly InlineGlyph[];
    maxLines?: number;
  },
): ParagraphLayout {
  const font = options.bold === true ? fonts.bold : fonts.regular;
  const measure = measurable(widthFunction(font, options.fontSize));
  return {
    lines: clipLines(
      breakLines(text, options.width, measure),
      options.maxLines,
      options.width,
      measure,
    ),
    headroom: needsHeadroom(text, options.fontSize, options.glyphs),
    lineHeight: (options.lineHeight ?? LINE_HEIGHT) * options.fontSize,
  };
}

/** 段落を組む。禁則に合わせて折り返す。`maxLines`を渡すと、その行数で切る。 */
export function paragraph(
  doc: PDFKit.PDFDocument,
  fonts: Fonts,
  text: string,
  options: {
    x: number;
    y: number;
    width: number;
    fontSize: number;
    bold?: boolean;
    lineHeight?: number;
    glyphs?: readonly InlineGlyph[];
    maxLines?: number;
  },
): number {
  const layout = paragraphLayout(fonts, text, options);
  let glyphs = options.glyphs ?? [];
  let baseline = options.y + layout.headroom + options.fontSize;
  for (const line of layout.lines) {
    const consumed = drawInlineLine(doc, fonts, line, {
      x: options.x,
      baselineY: baseline,
      fontSize: options.fontSize,
      bold: options.bold === true,
      glyphs,
    });
    glyphs = glyphs.slice(consumed);
    baseline += layout.lineHeight;
  }
  return options.y + layout.headroom + layout.lines.length * layout.lineHeight;
}

/** 折り返しを含めた段落の高さ。`maxLines`を渡すと、その行数で測る。 */
export function paragraphHeight(
  fonts: Fonts,
  text: string,
  options: {
    width: number;
    fontSize: number;
    bold?: boolean;
    lineHeight?: number;
    glyphs?: readonly InlineGlyph[];
    maxLines?: number;
  },
): number {
  const layout = paragraphLayout(fonts, text, options);
  return layout.headroom + layout.lines.length * layout.lineHeight;
}

/** 警告の語を囲む枠の、文字との間（pt）。 */
const WARNING_BOX_PADDING_X = 3;
const WARNING_BOX_PADDING_Y = 2;

/** 警告の語の枠と説明文の間（pt）。 */
const WARNING_BOX_GAP = 6;

/** 警告の枠の線の太さ（pt）。区切り線より太くしない。 */
const WARNING_BOX_LINE_WIDTH = 0.5;

/** 警告を置く枠。組む位置と幅、文字の大きさを渡す。 */
export interface WarningFrame {
  readonly x: number;
  readonly width: number;
  readonly fontSize: number;
}

export interface WarningLayout {
  readonly badgeWidth: number;
  readonly boxHeight: number;
  /** 説明文を枠と同じ行へ置けるか。 */
  readonly sameLine: boolean;
}

/**
 * 警告1件の組み方。語の枠の寸法と、説明文を枠の右へ置けるかを決める。
 * 説明文が枠の右に収まらないときは、枠の下へ本文の幅で置く。
 */
function warningLayout(
  fonts: Fonts,
  warning: {
    readonly badge: string;
    readonly description: string;
  },
  frame: WarningFrame,
): WarningLayout {
  const badgeWidth =
    textWidth(fonts.bold, frame.fontSize, warning.badge) +
    WARNING_BOX_PADDING_X * 2;
  const descriptionWidth = textWidth(
    fonts.regular,
    frame.fontSize,
    warning.description,
  );
  return {
    badgeWidth,
    boxHeight:
      frame.fontSize * INK_ASCENT +
      frame.fontSize * 0.15 +
      WARNING_BOX_PADDING_Y * 2,
    sameLine:
      descriptionWidth <= frame.width - badgeWidth - WARNING_BOX_GAP,
  };
}

/** 1行分の高さ。枠が行送りより高いときは枠の高さを採る。 */
function warningLineHeight(layout: WarningLayout, fontSize: number): number {
  return Math.max(LINE_HEIGHT * fontSize, layout.boxHeight);
}

export function warningHeight(
  fonts: Fonts,
  warning: {
    readonly badge: string;
    readonly description: string;
  },
  frame: WarningFrame,
): number {
  const layout = warningLayout(fonts, warning, frame);
  const headroom = rubyHeadroom(frame.fontSize);
  if (layout.sameLine) {
    return headroom + warningLineHeight(layout, frame.fontSize);
  }
  return (
    headroom +
    warningLineHeight(layout, frame.fontSize) +
    paragraphHeight(fonts, warning.description, {
      width: frame.width,
      fontSize: frame.fontSize,
    })
  );
}

/**
 * 警告を組む。語を0.5ptの黒枠で囲み、説明文は枠の右か下へ置く。紙面は色相を
 * 持てないため、Webのバッジの色に代えて枠の形で本文と区別する。
 */
export function drawWarning(
  doc: PDFKit.PDFDocument,
  fonts: Fonts,
  warning: {
    readonly badge: string;
    readonly description: string;
  },
  top: number,
  frame: WarningFrame,
): number {
  const layout = warningLayout(fonts, warning, frame);
  const headroom = rubyHeadroom(frame.fontSize);
  const baseline = top + headroom + frame.fontSize;
  const lineHeight = warningLineHeight(layout, frame.fontSize);
  const boxTop =
    baseline - frame.fontSize * INK_ASCENT - WARNING_BOX_PADDING_Y;
  doc
    .rect(frame.x, boxTop, layout.badgeWidth, layout.boxHeight)
    .lineWidth(WARNING_BOX_LINE_WIDTH)
    .strokeColor("#000000")
    .stroke();
  drawInlineLine(doc, fonts, warning.badge, {
    x: frame.x + WARNING_BOX_PADDING_X,
    baselineY: baseline,
    fontSize: frame.fontSize,
    bold: true,
    glyphs: [],
  });
  const nextTop = top + headroom + lineHeight;
  if (layout.sameLine) {
    drawInlineLine(doc, fonts, warning.description, {
      x: frame.x + layout.badgeWidth + WARNING_BOX_GAP,
      baselineY: baseline,
      fontSize: frame.fontSize,
      bold: false,
      glyphs: [],
    });
    return nextTop;
  }
  return paragraph(doc, fonts, warning.description, {
    x: frame.x,
    y: nextTop,
    width: frame.width,
    fontSize: frame.fontSize,
  });
}
