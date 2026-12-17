/**
 * 行のベースラインを固定して文字を描く。pdfkitの既定は書体ごとの
 * `ascender`で上端を決めるため、`baseline: "alphabetic"`で揃える。
 *
 * pdfkitへは、ファイルのパスではなくfontkitの字体そのものを渡す。パスを
 * 渡すとpdfkitが内部でもう一度fontkitで開き、可変フォントでない字体を
 * 可変として扱う経路に当たる。
 */

import type * as fontkit from "fontkit";

import { assertGlyph } from "./font-set";

export interface PdfTextWriter {
  font(source: fontkit.Font | string): this;
  fontSize(size: number): this;
  fillColor(color: string): this;
  text(
    text: string,
    x: number,
    y: number,
    options?: { lineBreak?: boolean; baseline?: number | string },
  ): this;
  widthOfString(text: string): number;
}

export interface TextDrawOptions {
  readonly x: number;
  /** 文字の基底線の縦位置。 */
  readonly baselineY: number;
  readonly fontSize: number;
  /** 文字の色。省略時は黒。 */
  readonly color?: string;
}

/**
 * 文字列を1本の書体で描く。描けない文字があれば、描く前に例外にする。
 *
 * 文字の塗り色は、描くたびに黒へ戻す。pdfkitの`fillColor`は描画命令を
 * その場で書き出すため、図形を白で塗ったあとの文字が白のままになる。
 */
export function drawTextOnBaseline(
  doc: PdfTextWriter,
  text: string,
  options: TextDrawOptions,
  font: fontkit.Font,
): number {
  for (const character of text) {
    assertGlyph(font, character);
  }
  doc.fillColor(options.color ?? "#000000");
  doc.font(font).fontSize(options.fontSize);
  doc.text(text, options.x, options.baselineY, {
    baseline: "alphabetic",
    lineBreak: false,
  });
  return options.x + doc.widthOfString(text);
}
