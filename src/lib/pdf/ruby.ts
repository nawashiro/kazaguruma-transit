import { annotateRuby } from "@/lib/ruby/annotate";

/** 紙面に置くルビの区間。`ruby`が無い区間は素の文字として組む。 */
export interface RubySegment {
  readonly text: string;
  readonly ruby?: string;
}

/**
 * ルビを振らない文字の目印。紙面には描かない。地点索引から得た名前のように、
 * 読みを保証できない表記を本文の途中で素のまま置くために、字ごとに前置する。
 */
export const NO_RUBY_MARK = "\uE000";

export function withoutRuby(text: string): string {
  return [...text].map((character) => `${NO_RUBY_MARK}${character}`).join("");
}

export function isRubyMarker(character: string): boolean {
  return character === NO_RUBY_MARK;
}

/**
 * 文をルビの区間に分ける。読み辞書の語だけに読みを添え、数字・時刻・辞書に
 * 無い語は素の文字としてまとめる。目印を前置した字は辞書の語でも素にする。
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
  const pushAnnotated = (chunk: string): void => {
    for (const run of annotateRuby(chunk)) {
      push(
        run.reading === undefined
          ? { text: run.text }
          : { text: run.text, ruby: run.reading },
      );
    }
  };

  let plain = false;
  let buffer = "";
  const flush = (): void => {
    if (buffer.length === 0) return;
    if (plain) {
      push({ text: buffer });
    } else {
      pushAnnotated(buffer);
    }
    buffer = "";
  };

  for (const character of text) {
    if (character === NO_RUBY_MARK) {
      flush();
      plain = true;
      continue;
    }
    if (plain) {
      push({ text: character });
      plain = false;
      continue;
    }
    buffer += character;
  }
  flush();
  return segments;
}

/** ルビを含む文を、ルビの文字を除いた本文へ戻す。 */
export function stripRuby(text: string): string {
  return rubySegments(text)
    .map((segment) => segment.text)
    .join("");
}
