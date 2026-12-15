import { annotateRuby } from "./annotate";

const KANJI = /[\u4e00-\u9fff\u3400-\u4dbf々]/u;
const NUMERAL = /[0-9０-９一二三四五六七八九十百千万]/gu;

/**
 * 辞書に無い語を含む名前を返す。1文字の語と数詞はルビを付けない規則なので、
 * それだけが残る名前は対象にしない。2字以上の漢字が素のまま残る名前だけを、
 * 辞書へ足すべき候補として返す。
 */
export function unreadableNames(names: readonly string[]): string[] {
  return names.filter((name) =>
    annotateRuby(name).some((run) => {
      if (run.reading !== undefined) return false;
      const kanji = [...run.text.replace(NUMERAL, "")].filter((character) =>
        KANJI.test(character),
      );
      return kanji.length >= 2;
    }),
  );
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
