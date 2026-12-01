/**
 * 紙面に置く固定の文言へルビを振る。
 *
 * Webの結果ページはRubyfulで漢字へルビを振る。紙面でも同じ読みを与えるため、
 * 紙面が自分で組む文言（役割の語、徒歩の注記、要約の語）にだけ読みを添える。
 * 地名と停留所名は情報源の表記をそのまま置き、読みを推測しない。
 */

/** 読みを持つ固定の文言。長い語から先に照合する。 */
export const RUBY_READINGS: Readonly<Record<string, string>> = {
  出発地: "しゅっぱつち",
  目的地: "もくてきち",
  停留所: "ていりゅうじょ",
  乗り換え: "のりかえ",
  乗車: "じょうしゃ",
  降車: "こうしゃ",
  乗換: "のりかえ",
  所要: "しょよう",
  行程: "こうてい",
  徒歩: "とほ",
  階段: "かいだん",
  勾配: "こうばい",
  坂道: "さかみち",
  遠い: "とおい",
  停: "てい",
};

const TERMS = Object.keys(RUBY_READINGS).sort(
  (left, right) => right.length - left.length,
);

/** ルビを振る範囲。`ruby`が無い区間は素の文字として組む。 */
export interface RubySegment {
  readonly text: string;
  readonly ruby?: string;
}

/**
 * 文をルビの区間に分ける。読みを持たない語と、ひらがな・記号だけの語は
 * 素の文字としてまとめる。
 */
export function rubySegments(text: string): RubySegment[] {
  const segments: RubySegment[] = [];
  let index = 0;
  while (index < text.length) {
    const term = TERMS.find((candidate) => text.startsWith(candidate, index));
    if (term === undefined) {
      const last = segments[segments.length - 1];
      const character = text[index];
      if (last !== undefined && last.ruby === undefined) {
        segments[segments.length - 1] = { text: last.text + character };
      } else {
        segments.push({ text: character });
      }
      index += character.length;
      continue;
    }
    segments.push({ text: term, ruby: RUBY_READINGS[term] });
    index += term.length;
  }
  return segments;
}

/** ルビを含む文を、ルビの文字を除いた本文へ戻す。 */
export function stripRuby(text: string): string {
  return rubySegments(text)
    .map((segment) => segment.text)
    .join("");
}
