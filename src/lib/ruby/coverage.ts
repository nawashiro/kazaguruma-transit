import { annotateRuby } from "./annotate";

const KANJI = /[\u4e00-\u9fff\u3400-\u4dbf々]/u;
const NUMERAL_KANJI = /^[〇一二三四五六七八九十百千万]$/u;
const DATE_TIME =
  /(?:[0-9０-９]+|[〇一二三四五六七八九十百千万]+)[年月日時分秒週]/gu;

/** ルビを付ける対象の漢字を返す。数字の漢字と、数字をともなう日付・時刻は除く。 */
export function rubyTargetKanji(text: string): string[] {
  return [...text.replace(DATE_TIME, "")].filter(
    (character) => KANJI.test(character) && !NUMERAL_KANJI.test(character),
  );
}

/** 読みの付いていない漢字を返す。数字の漢字と、数字をともなう日付・時刻は除く。 */
export function uncoveredKanji(text: string): string[] {
  return annotateRuby(text).flatMap((run) =>
    run.reading === undefined ? rubyTargetKanji(run.text) : [],
  );
}

/** 辞書に無い語を含む名前を返す。1文字の抜けも対象にする。 */
export function unreadableNames(names: readonly string[]): string[] {
  return names.filter((name) => uncoveredKanji(name).length > 0);
}

/** 辞書に無い語を含む名前を警告する。取り込みは止めない。 */
export function warnUnreadableNames(
  names: readonly string[],
  warn: (message: string) => void = (message) => console.warn(message),
): string[] {
  const unreadable = unreadableNames(names);
  if (unreadable.length > 0) {
    warn(
      `読み辞書に無い語を含む停留所名・路線名があります: ${unreadable.join("、")}`,
    );
  }
  return unreadable;
}
