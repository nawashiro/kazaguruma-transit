import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { tokenize, type KuromojiToken } from "kuromojin";

import type { RubyReading, RubyRun } from "../../src/lib/ruby/types";

const SOURCE_DIRECTORY = "src";
const GUIDE_DIRECTORY = "content/guides";
const DESTINATIONS_FILE = "data/destinations.json";
const LOCATION_ARTIFACT_FILE = "public/generated/location-data.json";
const LICENSE_FILE = "src/lib/license/openDataLicenses.json";
const APP_CONFIG_EXAMPLE_FILE = "app-config.json.example";

const KANJI = /[\u4e00-\u9fff\u3400-\u4dbf々]/u;
const DIGITS = /[0-9０-９]/u;
const HIRAGANA = /^[ぁ-ゖー]+$/u;

function katakanaToHiragana(value: string): string {
  return value.replace(/[\u30a1-\u30f6]/gu, (character) =>
    String.fromCharCode(character.charCodeAt(0) - 0x60),
  );
}

function isTestFile(filePath: string): boolean {
  return (
    filePath.includes("__tests__") ||
    filePath.includes("__mocks__") ||
    filePath.endsWith(".test.ts") ||
    filePath.endsWith(".test.tsx")
  );
}

async function listFiles(directory: string, extensions: readonly string[]): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFiles(entryPath, extensions)));
      continue;
    }
    if (extensions.some((extension) => entry.name.endsWith(extension))) {
      files.push(entryPath);
    }
  }
  return files.sort();
}

const STRING_LITERAL = /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/gu;
const JSX_TEXT = />([^<>{}]+)</gu;
const QUOTES = /^["'`]|["'`]$/gu;

function unquote(value: string): string {
  return value
    .replace(QUOTES, "")
    .replace(/\\n/gu, " ")
    .replace(/\\"/gu, '"')
    .replace(/\\'/gu, "'");
}

/**
 * 画面に出す文字を、文字列リテラルとJSXの文字から集める。クラス名やURLの
 * ような英数字だけの文字は、漢字を含まないため解析の対象にならない。
 */
export function collectSourceStrings(content: string): string[] {
  const strings: string[] = [];
  for (const match of content.matchAll(STRING_LITERAL)) {
    strings.push(unquote(match[0]));
  }
  for (const match of content.matchAll(JSX_TEXT)) {
    strings.push(match[1]);
  }
  return strings.filter((value) => KANJI.test(value));
}

/** 本文の明示ルビを取り除き、素の文字だけにする。 */
export function plainGuideText(markdown: string): string {
  return markdown.replace(/\{([^{}|]+)\|([^{}|]+)\}/gu, "$1");
}

interface SurfaceSegment {
  readonly kind: "kanji" | "kana";
  readonly text: string;
}

function segmentsOf(surface: string): SurfaceSegment[] {
  const segments: SurfaceSegment[] = [];
  for (const character of surface) {
    const kind = KANJI.test(character) ? "kanji" : "kana";
    const last = segments[segments.length - 1];
    if (last !== undefined && last.kind === kind) {
      segments[segments.length - 1] = { kind, text: last.text + character };
      continue;
    }
    segments.push({ kind, text: character });
  }
  return segments;
}

/**
 * 表記のひらがな・カタカナを、読みのひらがなと左から対応させる。漢字の連続ごとに
 * 読みを割り当て、送り仮名は素の区間として残す。対応が取れない場合は`null`。
 */
export function alignReading(surface: string, reading: string): RubyRun[] | null {
  const hiragana = katakanaToHiragana(reading);
  if (!HIRAGANA.test(hiragana) || !KANJI.test(surface)) {
    return null;
  }

  const segments = segmentsOf(surface);
  const runs: RubyRun[] = [];
  let cursor = 0;
  for (const segment of segments) {
    if (segment.kind === "kanji") {
      runs.push({ text: segment.text });
      continue;
    }
    const kana = katakanaToHiragana(segment.text);
    const at = hiragana.indexOf(kana, cursor);
    if (at === -1) {
      return null;
    }
    const previous = runs[runs.length - 1];
    if (at > cursor) {
      if (previous === undefined || previous.reading !== undefined) {
        return null;
      }
      runs[runs.length - 1] = {
        text: previous.text,
        reading: hiragana.slice(cursor, at),
      };
    }
    runs.push({ text: segment.text });
    cursor = at + kana.length;
  }

  if (segments[segments.length - 1]?.kind === "kanji") {
    const last = runs[runs.length - 1];
    const rest = hiragana.slice(cursor);
    if (rest.length === 0) {
      return null;
    }
    runs[runs.length - 1] = { text: last.text, reading: rest };
    cursor = hiragana.length;
  }
  return cursor === hiragana.length ? runs : null;
}

interface TokenReading {
  readonly surface: string;
  readonly reading: string;
}

function isNumberToken(token: KuromojiToken): boolean {
  return token.pos_detail_1 === "数" || token.pos === "数詞";
}

function isMergeableNoun(token: KuromojiToken): boolean {
  return (
    token.pos === "名詞" &&
    token.pos_detail_1 !== "数" &&
    token.pos_detail_1 !== "非自立" &&
    token.pos_detail_1 !== "代名詞"
  );
}

function readingOfToken(token: KuromojiToken): string | undefined {
  if (!KANJI.test(token.surface_form)) {
    return undefined;
  }
  const reading = token.reading;
  if (reading === undefined || reading === "*") {
    return undefined;
  }
  const hiragana = katakanaToHiragana(reading);
  return HIRAGANA.test(hiragana) ? hiragana : undefined;
}

/**
 * 語と読みを取り出す。連続する名詞は1語にもまとめ、個々の名詞も残す。まとめた語は
 * `障害者`や`東京都`のような複合語を1語として読むために使う。
 */
export function nounWords(tokens: readonly KuromojiToken[]): TokenReading[] {
  const words: TokenReading[] = [];
  let compound: TokenReading | null = null;

  const flush = (): void => {
    if (compound !== null) {
      words.push(compound);
      compound = null;
    }
  };

  for (const token of tokens) {
    const reading =
      token.pos === "記号" || isNumberToken(token) ? undefined : readingOfToken(token);
    if (reading === undefined) {
      flush();
      continue;
    }
    const surface = token.surface_form;
    words.push({ surface, reading });
    if (!isMergeableNoun(token)) {
      flush();
      continue;
    }
    compound =
      compound === null
        ? { surface, reading }
        : { surface: compound.surface + surface, reading: compound.reading + reading };
  }
  flush();
  return words;
}

function toEntry(surface: string, reading: string): RubyReading | null {
  if (!KANJI.test(surface) || DIGITS.test(surface) || [...surface].length < 2) {
    return null;
  }
  const runs = alignReading(surface, reading);
  if (runs === null) {
    return null;
  }
  return runs.length === 1 ? (runs[0].reading ?? null) : runs;
}

function countEntries(
  texts: readonly string[],
): Promise<Map<string, Map<string, number>>> {
  return (async () => {
    const counts = new Map<string, Map<string, number>>();
    for (const text of texts) {
      for (const { surface, reading } of nounWords(await tokenize(text))) {
        const entry = toEntry(surface, reading);
        if (entry === null) {
          continue;
        }
        const key = JSON.stringify(entry);
        const byKey = counts.get(surface) ?? new Map<string, number>();
        byKey.set(key, (byKey.get(key) ?? 0) + 1);
        counts.set(surface, byKey);
      }
    }
    return counts;
  })();
}

function bestReading(byKey: Map<string, number>): RubyReading {
  const [key] = [...byKey.entries()].sort(([leftKey, leftCount], [rightKey, rightCount]) =>
    leftCount === rightCount
      ? leftKey < rightKey
        ? -1
        : 1
      : rightCount - leftCount,
  )[0];
  return JSON.parse(key) as RubyReading;
}

/** 文字列の集まりから、表示に使う語の読みを取り出す。 */
export async function readingsOfTexts(
  texts: readonly string[],
): Promise<Record<string, RubyReading>> {
  const readings: Record<string, RubyReading> = {};
  for (const [surface, byKey] of await countEntries(texts)) {
    readings[surface] = bestReading(byKey);
  }
  return readings;
}

/** 1つの文字列から、表示に使う語の読みを取り出す。 */
export async function readingsOfText(
  text: string,
): Promise<Record<string, RubyReading>> {
  return readingsOfTexts([text]);
}

/** 辞書の生成元になる、アプリが表示する文字を集める。 */
export async function collectTexts(
  rootDirectory = process.cwd(),
): Promise<string[]> {
  const texts: string[] = [];

  const sourceFiles = await listFiles(path.join(rootDirectory, SOURCE_DIRECTORY), [
    ".ts",
    ".tsx",
  ]);
  for (const filePath of sourceFiles) {
    if (isTestFile(filePath)) continue;
    texts.push(...collectSourceStrings(await readFile(filePath, "utf8")));
  }

  for (const filePath of await listFiles(path.join(rootDirectory, GUIDE_DIRECTORY), [".md"])) {
    texts.push(plainGuideText(await readFile(filePath, "utf8")));
  }

  const destinations = JSON.parse(
    await readFile(path.join(rootDirectory, DESTINATIONS_FILE), "utf8"),
  ) as { places?: Array<{ name?: unknown }> };
  for (const place of destinations.places ?? []) {
    if (typeof place.name === "string") texts.push(place.name);
  }

  const licenses = JSON.parse(
    await readFile(path.join(rootDirectory, LICENSE_FILE), "utf8"),
  ) as Array<{ name?: unknown; licenseName?: unknown }>;
  for (const license of licenses) {
    if (typeof license.name === "string") texts.push(license.name);
    if (typeof license.licenseName === "string") {
      texts.push(license.licenseName);
    }
  }

  const example = JSON.parse(
    await readFile(path.join(rootDirectory, APP_CONFIG_EXAMPLE_FILE), "utf8"),
  ) as { support?: { heading?: unknown; message?: unknown } };
  if (typeof example.support?.heading === "string") {
    texts.push(example.support.heading);
  }
  if (typeof example.support?.message === "string") {
    texts.push(example.support.message);
  }

  texts.push(...(await collectLocationTexts(rootDirectory)));
  return texts;
}

interface LocationArtifact {
  readonly sources?: {
    readonly locations?: ReadonlyArray<{
      readonly category?: unknown;
      readonly locations?: ReadonlyArray<{ readonly name?: unknown }>;
    }>;
  };
  readonly derivedRegions?: Record<string, unknown>;
}

/** ビルド時に生成される地点データの、カテゴリ名・施設名・地域名を集める。 */
export async function collectLocationTexts(
  rootDirectory = process.cwd(),
): Promise<string[]> {
  let raw: string;
  try {
    raw = await readFile(path.join(rootDirectory, LOCATION_ARTIFACT_FILE), "utf8");
  } catch {
    throw new Error(
      `地点データがありません: ${LOCATION_ARTIFACT_FILE}。ビルドか地点データの生成を先に実行してください。`,
    );
  }

  const artifact = JSON.parse(raw) as LocationArtifact;
  const texts: string[] = [];
  for (const category of artifact.sources?.locations ?? []) {
    if (typeof category.category === "string") texts.push(category.category);
    for (const location of category.locations ?? []) {
      if (typeof location.name === "string") texts.push(location.name);
    }
  }
  for (const name of Object.values(artifact.derivedRegions ?? {})) {
    if (typeof name === "string") texts.push(name);
  }
  return texts;
}

/**
 * 集めた文字を解析し、表記と読みの対応を作る。同じ表記に複数の読みがあるときは
 * 出現回数の多い読みを採り、同数のときは文字列順で先の読みを採る。
 */
export async function collectReadings(
  rootDirectory = process.cwd(),
): Promise<Record<string, RubyReading>> {
  const texts = await collectTexts(rootDirectory);
  const counts = await countEntries(texts);

  const readings: Record<string, RubyReading> = {};
  for (const surface of [...counts.keys()].sort((left, right) =>
    left < right ? -1 : left > right ? 1 : 0,
  )) {
    readings[surface] = bestReading(counts.get(surface) ?? new Map());
  }
  return readings;
}

/** 生成物の文字列。並びを固定し、実行のたびに同じ内容になるようにする。 */
export function serializeReadings(
  readings: Record<string, RubyReading>,
): string {
  return `${JSON.stringify(readings, null, 2)}\n`;
}
