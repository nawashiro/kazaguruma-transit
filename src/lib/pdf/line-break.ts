/**
 * 日本語の折り返し。pdfkitの`text`は禁則処理をしないため、行頭に句読点が
 * 来ないように折る位置をここで決める。
 *
 * 禁則の範囲は、常用の句読点・括弧・引用符に限る。JIS X 4051の全規則は
 * 実装しない。行頭に置かない文字を行末へ送り、それで幅を超えるなら
 * 追い出しをやめて溢れさせる。文字を重ねたり落としたりはしない。
 */

/** 行頭に置かない文字。 */
export const FORBIDDEN_LINE_START: ReadonlySet<string> = new Set([
  ..."、。，．,.)）］｝」』】〉》〕｣!?！？:;：；%‰°ー々",
]);

/** 行末に置かない文字。 */
export const FORBIDDEN_LINE_END: ReadonlySet<string> = new Set([
  ..."(（［｛「『【〈《〔｢",
]);

/** 文字の幅を返す。幅の単位は呼び出し側が決める。 */
export type CharacterWidth = (character: string) => number;

function widthOf(
  characters: readonly string[],
  start: number,
  end: number,
  width: CharacterWidth,
): number {
  let total = 0;
  for (let index = start; index < end; index += 1) {
    total += width(characters[index]);
  }
  return total;
}

/**
 * 1行に収まる終端を探す。必ず1文字以上を入れる。
 */
function fittingEnd(
  characters: readonly string[],
  start: number,
  maxWidth: number,
  width: CharacterWidth,
): number {
  let total = 0;
  let end = start;
  while (end < characters.length) {
    const next = characters[end];
    if (next === "\n") {
      return end;
    }
    const nextWidth = width(next);
    if (total + nextWidth > maxWidth && end > start) {
      return end;
    }
    total += nextWidth;
    end += 1;
  }
  return end;
}

/**
 * 禁則に合わせて行の終端を手前へ寄せる。寄せた結果が空になるなら寄せない。
 */
function retreatForLineStart(
  characters: readonly string[],
  start: number,
  end: number,
  maxWidth: number,
  width: CharacterWidth,
): number {
  let adjusted = end;
  while (
    adjusted > start + 1 &&
    FORBIDDEN_LINE_START.has(characters[adjusted])
  ) {
    adjusted -= 1;
  }
  if (adjusted === end) {
    return end;
  }
  return widthOf(characters, start, adjusted, width) <= maxWidth
    ? adjusted
    : end;
}

/**
 * 語の途中で折らないよう、収まる範囲の最後の空白まで戻す。空白が無ければ
 * そのまま返す。
 */
function retreatForWordBoundary(
  characters: readonly string[],
  start: number,
  end: number,
): number {
  if (end >= characters.length || characters[end] === " ") {
    return end;
  }
  let lastSpace = -1;
  for (let index = start; index < end; index += 1) {
    if (characters[index] === " ") {
      lastSpace = index;
    }
  }
  return lastSpace > start ? lastSpace + 1 : end;
}

/**
 * 行末が開き括弧なら、次の文字まで同じ行へ取り込む。
 */
function extendForLineEnd(
  characters: readonly string[],
  start: number,
  end: number,
): number {
  let adjusted = end;
  while (
    adjusted > start + 1 &&
    adjusted < characters.length &&
    FORBIDDEN_LINE_END.has(characters[adjusted - 1])
  ) {
    adjusted += 1;
  }
  return adjusted;
}

/**
 * 文を`maxWidth`に収まる行へ分ける。返す行を連結すると元の文に戻る
 * （改行文字は行の区切りとして落とす）。
 */
export function breakLines(
  text: string,
  maxWidth: number,
  width: CharacterWidth,
): string[] {
  if (text.length === 0) {
    return [];
  }
  const characters = [...text];
  const lines: string[] = [];
  let start = 0;

  while (start < characters.length) {
    if (characters[start] === "\n") {
      start += 1;
      continue;
    }
    const end = fittingEnd(characters, start, maxWidth, width);
    if (characters[end] === "\n") {
      lines.push(characters.slice(start, end).join(""));
      start = end + 1;
      continue;
    }
    if (end >= characters.length) {
      lines.push(characters.slice(start).join(""));
      break;
    }
    const fitting = retreatForWordBoundary(characters, start, end);
    const retreated = retreatForLineStart(
      characters,
      start,
      fitting,
      maxWidth,
      width,
    );
    const adjusted = extendForLineEnd(characters, start, retreated);
    lines.push(characters.slice(start, adjusted).join(""));
    start = adjusted;
  }

  return lines.filter((line) => line.length > 0);
}
