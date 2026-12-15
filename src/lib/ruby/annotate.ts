import { RUBY_OVERRIDES } from "./overrides";
import generated from "./readings.generated.json";
import stopGenerated from "./stop-readings.generated.json";
import type { RubyReading, RubyReadings, RubyRun } from "./types";

export type { RubyReading, RubyReadings, RubyRun };

const KANJI = /[\u4e00-\u9fff\u3400-\u4dbf々]/u;
const TRAILING_KANA = /[\u3041-\u3096]+$/u;

function isKanjiOnly(text: string): boolean {
  return [...text].every((character) => KANJI.test(character));
}

/**
 * 語全体の読みを、末尾の送り仮名を外した区間へ分ける。送り仮名が漢字に挟まる語や、
 * 読みが送り仮名で終わらない語は、語全体のルビのままにする。
 */
export function splitReading(surface: string, reading: string): RubyRun[] {
  const match = TRAILING_KANA.exec(surface);
  if (match !== null) {
    const suffix = match[0];
    const base = surface.slice(0, surface.length - suffix.length);
    if (
      base.length > 0 &&
      isKanjiOnly(base) &&
      reading.endsWith(suffix) &&
      reading.length > suffix.length
    ) {
      return [
        { text: base, reading: reading.slice(0, reading.length - suffix.length) },
        { text: suffix },
      ];
    }
  }
  return [{ text: surface, reading }];
}

interface Candidate {
  readonly key: string;
  readonly reading: RubyReading;
}

interface Match extends Candidate {
  readonly start: number;
}

function compile(readings: RubyReadings): Map<string, Candidate[]> {
  const byFirstCharacter = new Map<string, Candidate[]>();
  for (const [key, reading] of Object.entries(readings)) {
    if (key.length === 0) continue;
    const first = key[0];
    const candidates = byFirstCharacter.get(first) ?? [];
    candidates.push({ key, reading });
    byFirstCharacter.set(first, candidates);
  }
  for (const candidates of byFirstCharacter.values()) {
    candidates.sort((left, right) => right.key.length - left.key.length);
  }
  return byFirstCharacter;
}

/** 左から走査し、最長一致した語を位置つきで返す。 */
function findMatches(
  text: string,
  byFirstCharacter: Map<string, Candidate[]>,
): Match[] {
  const matches: Match[] = [];
  let index = 0;
  while (index < text.length) {
    const candidates = byFirstCharacter.get(text[index]);
    const matched = candidates?.find((candidate) =>
      text.startsWith(candidate.key, index),
    );
    if (matched === undefined) {
      const character = String.fromCodePoint(text.codePointAt(index) ?? 0);
      index += character.length;
      continue;
    }
    matches.push({ ...matched, start: index });
    index += matched.key.length;
  }
  return matches;
}

function appendRun(runs: RubyRun[], run: RubyRun): void {
  const last = runs[runs.length - 1];
  if (
    run.reading === undefined &&
    last !== undefined &&
    last.reading === undefined
  ) {
    runs[runs.length - 1] = { text: last.text + run.text };
    return;
  }
  runs.push(run);
}

function appendReading(
  runs: RubyRun[],
  key: string,
  reading: RubyReading,
): void {
  const keyRuns =
    typeof reading === "string" ? splitReading(key, reading) : reading;
  for (const run of keyRuns) appendRun(runs, run);
}

/** 文字列を辞書の語で区切り、一致しない文字は素の文字としてまとめる。 */
function appendAnnotated(
  runs: RubyRun[],
  text: string,
  byFirstCharacter: Map<string, Candidate[]>,
): void {
  let index = 0;
  while (index < text.length) {
    const candidates = byFirstCharacter.get(text[index]);
    const matched = candidates?.find((candidate) =>
      text.startsWith(candidate.key, index),
    );
    if (matched === undefined) {
      const character = String.fromCodePoint(text.codePointAt(index) ?? 0);
      appendRun(runs, { text: character });
      index += character.length;
      continue;
    }
    appendReading(runs, matched.key, matched.reading);
    index += matched.key.length;
  }
}

const compiledCache = new WeakMap<RubyReadings, Map<string, Candidate[]>>();

function compiled(readings: RubyReadings): Map<string, Candidate[]> {
  const cached = compiledCache.get(readings);
  if (cached !== undefined) return cached;
  const result = compile(readings);
  compiledCache.set(readings, result);
  return result;
}

/** アプリに同梱する辞書。生成した語を上書きが置き換える。 */
export const READINGS: RubyReadings = {
  ...(generated as unknown as RubyReadings),
  ...(stopGenerated as unknown as RubyReadings),
  ...RUBY_OVERRIDES,
};

/**
 * 文字列をルビの区間へ分ける。上書きの語は位置によらず優先し、その間を
 * 生成した辞書の最長一致で埋める。
 */
export function annotateRuby(
  text: string,
  readings: RubyReadings = READINGS,
  overrides: RubyReadings = RUBY_OVERRIDES,
): RubyRun[] {
  const runs: RubyRun[] = [];
  const priority = findMatches(text, compiled(overrides));
  const dictionary = compiled(readings);

  let cursor = 0;
  for (const match of priority) {
    if (match.start > cursor) {
      appendAnnotated(runs, text.slice(cursor, match.start), dictionary);
    }
    appendReading(runs, match.key, match.reading);
    cursor = match.start + match.key.length;
  }
  if (cursor < text.length) {
    appendAnnotated(runs, text.slice(cursor), dictionary);
  }
  return runs;
}
