import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { tokenize, type KuromojiToken } from "kuromojin";

const SOURCE_DIRECTORY = "src";
const GUIDE_DIRECTORY = "content/guides";
const DESTINATIONS_FILE = "data/destinations.json";

const KANJI = /[\u4e00-\u9fff\u3400-\u4dbf々]/u;
const DIGITS = /[0-9０-９]/u;
const HIRAGANA = /^[ぁ-ゖー]+$/u;
const KANJI_WITH_TRAILING_KANA =
  /^[\u4e00-\u9fff\u3400-\u4dbf々]+[\u3041-\u3096]*$/u;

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
  return files;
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

function readingOf(token: KuromojiToken): string | undefined {
  if (token.pos === "記号" || token.pos_detail_1 === "数") return undefined;
  const surface = token.surface_form;
  if (!KANJI.test(surface) || DIGITS.test(surface)) return undefined;
  if ([...surface].length < 2) return undefined;
  if (!KANJI_WITH_TRAILING_KANA.test(surface)) return undefined;
  if (token.reading === undefined || token.reading === "*") return undefined;
  const reading = katakanaToHiragana(token.reading);
  if (!HIRAGANA.test(reading)) return undefined;
  return reading;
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
  return texts;
}

/**
 * 集めた文字を解析し、表記と読みの対応を作る。同じ表記に複数の読みがあるときは
 * 出現回数の多い読みを採り、同数のときは文字コード順で先の読みを採る。
 */
export async function collectReadings(
  rootDirectory = process.cwd(),
): Promise<Record<string, string>> {
  const texts = await collectTexts(rootDirectory);
  const counts = new Map<string, Map<string, number>>();
  for (const text of texts) {
    for (const token of await tokenize(text)) {
      const reading = readingOf(token);
      if (reading === undefined) continue;
      const surface = token.surface_form;
      const byReading = counts.get(surface) ?? new Map<string, number>();
      byReading.set(reading, (byReading.get(reading) ?? 0) + 1);
      counts.set(surface, byReading);
    }
  }

  const readings: Record<string, string> = {};
  for (const [surface, byReading] of [...counts.entries()].sort(([left], [right]) =>
    left < right ? -1 : left > right ? 1 : 0,
  )) {
    const reading = [...byReading.entries()].sort(([leftReading, leftCount], [rightReading, rightCount]) =>
      leftCount === rightCount
        ? leftReading < rightReading
          ? -1
          : 1
        : rightCount - leftCount,
    )[0][0];
    readings[surface] = reading;
  }
  return readings;
}

/** 生成物の文字列。並びを固定し、実行のたびに同じ内容になるようにする。 */
export function serializeReadings(readings: Record<string, string>): string {
  return `${JSON.stringify(readings, null, 2)}\n`;
}
