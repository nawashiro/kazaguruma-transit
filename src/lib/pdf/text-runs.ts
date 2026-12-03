/**
 * 1本の書体では字形を持たない文字を、別の書体へ回すための分割。
 *
 * pdfkitの`font()`は書体の配列を受け付けない。代わりに文字ごとに書体を
 * 選び、同じ書体が続く範囲を1回の描画にまとめる。呼び出し側は連なりを
 * 順に描き、ベースラインを揃える。
 */

export type RunFont = "primary" | "fallback";

export interface TextRun {
  readonly font: RunFont;
  readonly text: string;
}

export interface RunFonts {
  /** 文字を主書体で描けるか。 */
  readonly primaryHas: (character: string) => boolean;
  /** 文字を副書体で描けるか。 */
  readonly fallbackHas: (character: string) => boolean;
}

export function splitRuns(
  text: string,
  primaryHas: (character: string) => boolean,
  fallbackHas: (character: string) => boolean,
): TextRun[] {
  const runs: TextRun[] = [];
  for (const character of text) {
    const font: RunFont = primaryHas(character) ? "primary" : "fallback";
    const useable: RunFont =
      font === "fallback" && !fallbackHas(character) ? "primary" : font;
    const last = runs[runs.length - 1];
    if (last !== undefined && last.font === useable) {
      runs[runs.length - 1] = { font: last.font, text: last.text + character };
    } else {
      runs.push({ font: useable, text: character });
    }
  }
  return runs;
}
