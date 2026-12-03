/**
 * 紙面に置く固定の文言へルビを振る。
 *
 * Webの結果ページはRubyfulで漢字へルビを振る。紙面でも同じ読みを与えるため、
 * 紙面が自分で組む文言（役割の語、徒歩の注記、要約の語）にだけ読みを添える。
 * 地名と停留所名は情報源の表記をそのまま置き、読みを推測しない。
 */

/**
 * ルビを振る単位。`reading`を持つ区間にだけ読みを添え、持たない区間は
 * 送り仮名として素の文字で組む。
 */
export interface RubyRun {
  readonly text: string;
  readonly reading?: string;
}

/**
 * 読みを持つ固定の文言。長い語から先に照合する。
 *
 * 読みをどの字に割り当てるかは区間で示す。読みの文字列から送り仮名の位置を
 * 推し量ると、同じ仮名を含む語で字を取り違える。
 */
export const RUBY_READINGS: Readonly<Record<string, readonly RubyRun[]>> = {
  出発地: [{ text: "出発地", reading: "しゅっぱつち" }],
  目的地: [{ text: "目的地", reading: "もくてきち" }],
  停留所: [{ text: "停留所", reading: "ていりゅうじょ" }],
  乗り換え: [
    { text: "乗", reading: "の" },
    { text: "り" },
    { text: "換", reading: "か" },
    { text: "え" },
  ],
  乗車: [{ text: "乗車", reading: "じょうしゃ" }],
  降車: [{ text: "降車", reading: "こうしゃ" }],
  乗換: [{ text: "乗換", reading: "のりかえ" }],
  所要: [{ text: "所要", reading: "しょよう" }],
  行程: [{ text: "行程", reading: "こうてい" }],
  徒歩: [{ text: "徒歩", reading: "とほ" }],
  階段: [{ text: "階段", reading: "かいだん" }],
  勾配: [{ text: "勾配", reading: "こうばい" }],
  坂道: [{ text: "坂道", reading: "さかみち" }],
  遠い: [
    { text: "遠", reading: "とお" },
    { text: "い" },
  ],
  停: [{ text: "停", reading: "てい" }],
  最寄り: [
    { text: "最", reading: "も" },
    { text: "寄", reading: "よ" },
    { text: "り" },
  ],
  印刷: [{ text: "印刷", reading: "いんさつ" }],
  障害: [{ text: "障害", reading: "しょうがい" }],
  経路: [{ text: "経路", reading: "けいろ" }],
  距離: [{ text: "距離", reading: "きょり" }],
  道のり: [
    { text: "道", reading: "みち" },
    { text: "のり" },
  ],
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
  const push = (segment: RubySegment): void => {
    const last = segments[segments.length - 1];
    if (
      segment.ruby === undefined &&
      last !== undefined &&
      last.ruby === undefined
    ) {
      segments[segments.length - 1] = { text: last.text + segment.text };
      return;
    }
    segments.push(segment);
  };
  let index = 0;
  while (index < text.length) {
    const term = TERMS.find((candidate) => text.startsWith(candidate, index));
    if (term === undefined) {
      const character = String.fromCodePoint(text.codePointAt(index) ?? 0);
      push({ text: character });
      index += character.length;
      continue;
    }
    for (const run of RUBY_READINGS[term]) {
      push(run.reading === undefined
        ? { text: run.text }
        : { text: run.text, ruby: run.reading });
    }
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
