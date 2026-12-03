const DROPPED_SYMBOLS =
  /[、。，．・「」『』（）()！？!?：:；;／/\\|.,#"'`~＊*＋+＝=＜＞<>\[\]{}]/gu;
const WHITESPACE = /\s+/gu;

/**
 * 見出しの文字からアンカーを作る。
 *
 * 空白の連なりを `-` 1つにまとめ、句読点と記号を落とし、英字を小文字にする。
 * 日本語の文字はそのまま残す。結果が空になるとアンカーとして機能しないので、
 * 呼び出し側は空を弾く。
 */
export function slugify(text: string): string {
  return text
    .replace(WHITESPACE, "-")
    .replace(DROPPED_SYMBOLS, "")
    .replace(/-{2,}/gu, "-")
    .replace(/^-|-$/gu, "")
    .toLowerCase();
}

/** 同じアンカーが繰り返されたときに連番を付ける。 */
export class Slugger {
  private readonly seen = new Map<string, number>();

  take(base: string): string {
    const count = this.seen.get(base) ?? 0;
    this.seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  }
}
