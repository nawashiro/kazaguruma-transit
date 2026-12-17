/**
 * 日本語の折り返し。pdfkitの`text`は禁則処理をしないため、行頭に句読点が
 * 来ないように折る位置をここで決める。
 *
 * 禁則の範囲は、常用の句読点・括弧・引用符に限る。JIS X 4051の全規則は
 * 実装しない。行頭に置かない文字を行末へ送り、それで幅を超えるなら
 * 追い出しをやめて溢れさせる。文字を重ねたり落としたりはしない。
 *
 * 行は文字ではなく組版単位で折る。ルビは親文字より長いことがあり、区間の
 * 幅を親文字の幅で測ると行が版面からはみ出す。ルビを持つ語は1つの単位と
 * し、途中で分割しない。
 */

/** 行頭に置かない文字。 */
export const FORBIDDEN_LINE_START: ReadonlySet<string> = new Set([
  ..."、。，．,.)）］｝」』】〉》〕｣!?！？:;：；%‰°ー々",
]);

/** 行末に置かない文字。 */
export const FORBIDDEN_LINE_END: ReadonlySet<string> = new Set([
  ..."(（［｛「『【〈《〔｢",
]);

/** 折り返す単位。ルビを持つ語は、その語全体を1つの単位にする。 */
export interface LineUnit {
  readonly text: string;
  readonly width: number;
}

function firstCharacter(unit: LineUnit): string | undefined {
  return [...unit.text][0];
}

function lastCharacter(unit: LineUnit): string | undefined {
  return [...unit.text].at(-1);
}

function widthOf(
  units: readonly LineUnit[],
  start: number,
  end: number,
): number {
  let total = 0;
  for (let index = start; index < end; index += 1) {
    total += units[index].width;
  }
  return total;
}

/**
 * 1行に収まる終端を探す。必ず1単位以上を入れる。
 */
function fittingEnd(
  units: readonly LineUnit[],
  start: number,
  maxWidth: number,
): number {
  let total = 0;
  let end = start;
  while (end < units.length) {
    const next = units[end];
    if (next.text === "\n") {
      return end;
    }
    if (total + next.width > maxWidth && end > start) {
      return end;
    }
    total += next.width;
    end += 1;
  }
  return end;
}

/**
 * 禁則に合わせて行の終端を手前へ寄せる。寄せた結果が空になるなら寄せない。
 */
function retreatForLineStart(
  units: readonly LineUnit[],
  start: number,
  end: number,
  maxWidth: number,
): number {
  let adjusted = end;
  while (
    adjusted > start + 1 &&
    FORBIDDEN_LINE_START.has(firstCharacter(units[adjusted]) ?? "")
  ) {
    adjusted -= 1;
  }
  if (adjusted === end) {
    return end;
  }
  return widthOf(units, start, adjusted) <= maxWidth ? adjusted : end;
}

/**
 * 語の途中で折らないよう、収まる範囲の最後の空白まで戻す。空白が無ければ
 * そのまま返す。
 */
function retreatForWordBoundary(
  units: readonly LineUnit[],
  start: number,
  end: number,
): number {
  if (end >= units.length || units[end].text === " ") {
    return end;
  }
  let lastSpace = -1;
  for (let index = start; index < end; index += 1) {
    if (units[index].text === " ") {
      lastSpace = index;
    }
  }
  return lastSpace > start ? lastSpace + 1 : end;
}

/**
 * 行末が開き括弧なら、次の単位まで同じ行へ取り込む。
 */
function extendForLineEnd(
  units: readonly LineUnit[],
  start: number,
  end: number,
): number {
  let adjusted = end;
  while (
    adjusted > start + 1 &&
    adjusted < units.length &&
    FORBIDDEN_LINE_END.has(lastCharacter(units[adjusted - 1]) ?? "")
  ) {
    adjusted += 1;
  }
  return adjusted;
}

/**
 * 単位を`maxWidth`に収まる行へ分ける。返す行を連結すると元の単位に戻る
 * （改行文字は行の区切りとして落とす）。1単位だけが幅を超えるときは、
 * その単位を分割せずに溢れさせる。
 */
export function breakLines<T extends LineUnit>(
  units: readonly T[],
  maxWidth: number,
): T[][] {
  if (units.length === 0) {
    return [];
  }
  const lines: T[][] = [];
  let start = 0;

  while (start < units.length) {
    if (units[start].text === "\n") {
      start += 1;
      continue;
    }
    const end = fittingEnd(units, start, maxWidth);
    if (units[end]?.text === "\n") {
      lines.push(units.slice(start, end));
      start = end + 1;
      continue;
    }
    if (end >= units.length) {
      lines.push(units.slice(start));
      break;
    }
    const fitting = retreatForWordBoundary(units, start, end);
    const retreated = retreatForLineStart(units, start, fitting, maxWidth);
    const adjusted = extendForLineEnd(units, start, retreated);
    lines.push(units.slice(start, adjusted));
    start = adjusted;
  }

  return lines.filter((line) => line.length > 0);
}
