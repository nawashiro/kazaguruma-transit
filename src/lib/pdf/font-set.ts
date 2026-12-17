/**
 * 紙面の組版に使う2本の書体を読み込む。
 *
 * Noto Sans CJK JPは SIL Open Font License 1.1。
 * https://github.com/notofonts/noto-cjk
 * 時刻を縦に並べる紙面のため、数字が0.555emで揃う等幅の数字を使う。
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import * as fontkit from "fontkit";

export interface PrintFontLabel {
  readonly fileName: string;
  readonly role: "regular" | "bold";
}

export const PRINT_FONT_LABELS: readonly PrintFontLabel[] = [
  { fileName: "NotoSansCJKjp-Regular.otf", role: "regular" },
  { fileName: "NotoSansCJKjp-Bold.otf", role: "bold" },
];

export interface PrintFonts {
  readonly regular: fontkit.Font;
  readonly bold: fontkit.Font;
}

/**
 * 字体の置き場所から2本を読む。組版の途中で初めて欠けに気づくのを避ける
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

/** 文字を書体で描けることを確かめ、描けなければ例外にする。 */
export function assertGlyph(font: fontkit.Font, character: string): void {
  const codePoint = character.codePointAt(0) ?? 0;
  if (!font.hasGlyphForCodePoint(codePoint)) {
    throw new Error(
      `組版に使う書体が字形を持ちません: ${character} (U+${codePoint
        .toString(16)
        .toUpperCase()})`,
    );
  }
}
