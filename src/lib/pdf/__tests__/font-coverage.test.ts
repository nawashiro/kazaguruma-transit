/** @jest-environment node */

import { readFileSync } from "node:fs";
import path from "node:path";

import ts from "typescript";

import { loadPrintFonts } from "../font-set";
import { GLYPH_PLACEHOLDER } from "../icons";
import { NO_RUBY_MARK } from "../ruby";
import {
  printFontsAvailable,
  printFontsDirectory,
} from "../test-support/print-fonts";

// jest.setup.js mocks fs for API tests; read the real files here.
jest.unmock("fs");

const directory = printFontsDirectory();
const describeIfFonts = printFontsAvailable(directory) ? describe : describe.skip;

const root = process.cwd();
const PRINT_SOURCES = [
  "src/lib/pdf/request.ts",
  "src/lib/pdf/route-sheet.ts",
  "src/lib/pdf/location-sheet.ts",
  "src/lib/pdf/typography.ts",
  "src/lib/pdf/icons.ts",
  "src/lib/pdf/map-image.ts",
  "src/lib/transit/walk-access-level.ts",
];

const MARKERS = new Set([
  GLYPH_PLACEHOLDER.codePointAt(0),
  NO_RUBY_MARK.codePointAt(0),
]);

function addCharacters(characters: Set<number>, text: string): void {
  for (const character of text) {
    const codePoint = character.codePointAt(0) ?? 0;
    if (codePoint > 0x20 && !MARKERS.has(codePoint)) {
      characters.add(codePoint);
    }
  }
}

function sourceCharacters(characters: Set<number>): void {
  for (const relativePath of PRINT_SOURCES) {
    const file = path.join(root, relativePath);
    const source = ts.createSourceFile(
      file,
      readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TS,
    );
    const visit = (node: ts.Node): void => {
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
        addCharacters(characters, node.text);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
}

function destinationCharacters(characters: Set<number>): void {
  const file = path.join(root, "data/destinations.json");
  const visit = (value: unknown): void => {
    if (typeof value === "string") {
      addCharacters(characters, value);
    } else if (Array.isArray(value)) {
      value.forEach(visit);
    } else if (value !== null && typeof value === "object") {
      Object.values(value).forEach(visit);
    }
  };
  visit(JSON.parse(readFileSync(file, "utf8")));
}

function describeMissing(missing: readonly string[]): string {
  return missing
    .map(
      (character) =>
        `${character} (U+${(character.codePointAt(0) ?? 0)
          .toString(16)
          .toUpperCase()})`,
    )
    .join(", ");
}

describeIfFonts("紙面の文字の字形", () => {
  it("目的地と紙面の固定の文言の文字をNotoが持つ", () => {
    const characters = new Set<number>();
    sourceCharacters(characters);
    destinationCharacters(characters);

    const fonts = loadPrintFonts(directory);
    const missing = [...characters]
      .filter((codePoint) => !fonts.regular.hasGlyphForCodePoint(codePoint))
      .map((codePoint) => String.fromCodePoint(codePoint));

    expect(describeMissing(missing)).toBe("");
  });
});
