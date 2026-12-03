/**
 * 紙面の組版に使う3本の書体を読み込む。
 *
 * BIZ UDGothicはユニバーサルデザインの和文書体で、SIL Open Font License 1.1。
 * https://github.com/googlefonts/morisawa-biz-ud-gothic
 * 時刻を縦に並べる紙面のため、数字が0.5emで揃う等幅のUDGothicを使う。
 *
 * Noto Sans CJK JPは、BIZ UDGothicが持たない字形を補う。同じくOFL 1.1。
 * https://github.com/notofonts/noto-cjk
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import * as fontkit from "fontkit";

export interface PrintFontLabel {
  readonly fileName: string;
  readonly role: "primaryRegular" | "primaryBold" | "fallback";
}

export const PRINT_FONT_LABELS: readonly PrintFontLabel[] = [
  { fileName: "BIZUDGothic-Regular.ttf", role: "primaryRegular" },
  { fileName: "BIZUDGothic-Bold.ttf", role: "primaryBold" },
  { fileName: "NotoSansCJKjp-Regular.otf", role: "fallback" },
];

export interface PrintFonts {
  readonly primaryRegular: fontkit.Font;
  readonly primaryBold: fontkit.Font;
  readonly fallback: fontkit.Font;
}

/**
 * 字体の置き場所から3本を読む。組版の途中で初めて欠けに気づくのを避ける
 * ため、読み込みは1か所にまとめ、欠けていれば例外にする。
 */
export function loadPrintFonts(directory: string): PrintFonts {
  const loaded: Partial<Record<PrintFontLabel["role"], fontkit.Font>> = {};
  for (const label of PRINT_FONT_LABELS) {
    const path = join(directory, label.fileName);
    try {
      loaded[label.role] = fontkit.create(readFileSync(path));
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`フォントを読めません: ${path}: ${detail}`);
    }
  }
  return loaded as PrintFonts;
}

/** 文字の送り幅を、フォントサイズの倍数で返す。 */
export function advanceEm(font: fontkit.Font, character: string): number {
  return font.layout(character).advanceWidth / font.unitsPerEm;
}

/** 文字を主書体で描けるか。 */
export function primaryHas(font: fontkit.Font, character: string): boolean {
  return font.hasGlyphForCodePoint(character.codePointAt(0) ?? 0);
}
