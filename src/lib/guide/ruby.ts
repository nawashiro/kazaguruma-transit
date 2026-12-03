import { GuideContentError } from "./errors";
import type { GuideSegment } from "./types";

const OPEN = "{";
const CLOSE = "}";
const SEGMENT_PATTERN = /^([^{}|]*)\|([^{}|]*)$/u;
const KANJI_PATTERN = /[\u4e00-\u9fff\u3400-\u4dbf]/u;

/**
 * 本文のルビ記法を区間へ分ける。
 *
 * `{漢字|かんじ}` をルビの区間、それ以外を素の文字の区間にする。`\{` と `\}` は
 * 文字としての波括弧になる。読みと本文のどちらが欠けても、漢字を含まない区間も
 * エラーにする。字面だけのルビは振れない。
 */
export function expandRuby(text: string, source: string): GuideSegment[] {
  const segments: GuideSegment[] = [];
  let buffer = "";
  let index = 0;

  const flushText = (): void => {
    if (buffer.length === 0) return;
    segments.push({ type: "text", text: buffer });
    buffer = "";
  };

  while (index < text.length) {
    const character = text[index];

    if (character === "\\") {
      const next = text[index + 1];
      if (next === OPEN || next === CLOSE) {
        buffer += next;
        index += 2;
        continue;
      }
      buffer += character;
      index += 1;
      continue;
    }

    if (character !== OPEN) {
      buffer += character;
      index += 1;
      continue;
    }

    const closeIndex = text.indexOf(CLOSE, index + 1);
    if (closeIndex === -1) {
      throw new GuideContentError(source, `ルビの閉じ波括弧がない: ${text.slice(index)}`);
    }

    const inner = text.slice(index + 1, closeIndex);
    const match = SEGMENT_PATTERN.exec(inner);
    if (match === null) {
      throw new GuideContentError(source, `ルビの区切りがない: {${inner}}`);
    }

    const [, base, reading] = match;
    if (base.length === 0) {
      throw new GuideContentError(source, `ルビの本文が空: {${inner}}`);
    }
    if (reading.length === 0) {
      throw new GuideContentError(source, `ルビの読みが空: {${inner}}`);
    }
    if (!KANJI_PATTERN.test(base)) {
      throw new GuideContentError(source, `ルビの本文に漢字がない: {${inner}}`);
    }

    flushText();
    segments.push({ type: "ruby", text: base, reading });
    index = closeIndex + 1;
  }

  flushText();
  return segments;
}

/** ルビを展開した素の文字。アンカーの原料に使う。 */
export function plainText(text: string, source: string): string {
  return expandRuby(text, source)
    .map((segment) => segment.text)
    .join("");
}
