/**
 * 行のベースラインを固定して、書体の切り替えで文字が上下にずれないように
 * 描く。pdfkitの既定は書体ごとの`ascender`で上端を決めるため、副書体へ
 * 切り替えた文字だけ位置が変わる（実測で12ptの行が3.4ptずれた）。
 *
 * pdfkitへは、ファイルのパスではなくfontkitの字体そのものを渡す。パスを
 * 渡すとpdfkitが内部でもう一度fontkitで開き、可変フォントでない字体を
 * 可変として扱う経路に当たる。
 */

import type * as fontkit from "fontkit";

import type { TextRun } from "./text-runs";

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

export interface RunDrawOptions {
  readonly x: number;
  /** 文字の基底線の縦位置。 */
  readonly baselineY: number;
  readonly fontSize: number;
  /** 文字の色。省略時は黒。 */
  readonly color?: string;
}

export interface RunFonts {
  readonly primary: fontkit.Font;
  readonly fallback: fontkit.Font;
}

/**
 * 連なりを順に描く。各連なりは同じベースラインに載せる。
 * `ascender`の違う書体が混ざっても、`baseline: "alphabetic"`で揃う。
 *
 * 文字の塗り色は、描くたびに黒へ戻す。pdfkitの`fillColor`は描画命令を
 * その場で書き出すため、図形を白で塗ったあとの文字が白のままになる。
 */
export function drawRunsOnBaseline(
  doc: PdfTextWriter,
  runs: readonly TextRun[],
  options: RunDrawOptions,
  fonts: RunFonts,
): number {
  let cursorX = options.x;
  doc.fillColor(options.color ?? "#000000");
  for (const run of runs) {
    if (run.text.length === 0) {
      continue;
    }
    doc
      .font(run.font === "primary" ? fonts.primary : fonts.fallback)
      .fontSize(options.fontSize);
    doc.text(run.text, cursorX, options.baselineY, {
      baseline: "alphabetic",
      lineBreak: false,
    });
    cursorX += doc.widthOfString(run.text);
  }
  return cursorX;
}

/** 連なりを描いたときの幅を返す。 */
export function measureRuns(
  doc: PdfTextWriter,
  runs: readonly TextRun[],
  fontSize: number,
  fonts: RunFonts,
): number {
  let total = 0;
  for (const run of runs) {
    doc
      .font(run.font === "primary" ? fonts.primary : fonts.fallback)
      .fontSize(fontSize);
    total += doc.widthOfString(run.text);
  }
  return total;
}
