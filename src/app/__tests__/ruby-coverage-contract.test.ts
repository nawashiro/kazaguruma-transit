/** @jest-environment node */

import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type * as TypeScript from "typescript";

jest.unmock("fs");
const ts: typeof import("typescript") = jest.requireActual("typescript");

const SOURCE_ROOTS = ["src/app", "src/components"];
const COVERING_COMPONENTS = new Set([
  "RubyText",
  "Ruby",
  "Button",
  "SectionHeading",
]);
const OPAQUE_ELEMENTS = new Set([
  "ruby",
  "rt",
  "rp",
  "svg",
  "math",
  "foreignObject",
  "script",
  "style",
  "option",
  "select",
  "textarea",
  "title",
  "code",
  "pre",
]);
const KANJI_RUN = /[\u4e00-\u9fff\u3400-\u4dbf々]{2,}/u;
const DIGITS = /[0-9０-９]/u;

type Violation = {
  path: string;
  line: number;
  text: string;
};

function listTsxFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__" || entry.name === "__mocks__") return [];
      return listTsxFiles(entryPath);
    }
    if (!entry.isFile() || !entry.name.endsWith(".tsx")) return [];
    if (entry.name.includes(".test.")) return [];
    return [entryPath];
  });
}

function attributeValue(
  node: TypeScript.JsxElement,
  name: string,
): string | null {
  for (const property of node.openingElement.attributes.properties) {
    if (
      ts.isJsxAttribute(property) &&
      ts.isIdentifier(property.name) &&
      property.name.text === name &&
      property.initializer !== undefined &&
      ts.isStringLiteral(property.initializer)
    ) {
      return property.initializer.text;
    }
  }
  return null;
}

function elementName(
  node: TypeScript.JsxElement,
  sourceFile: TypeScript.SourceFile,
): string {
  const tag = node.openingElement.tagName;
  return ts.isIdentifier(tag) ? tag.text : tag.getText(sourceFile);
}

function isCustomComponent(name: string): boolean {
  return /^[A-Z]/.test(name);
}

function findViolations(
  filePath: string,
  content: string,
): Violation[] {
  const sourceFile = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const violations: Violation[] = [];

  const visit = (node: TypeScript.Node, covered: boolean): void => {
    if (ts.isJsxElement(node)) {
      const name = elementName(node, sourceFile);
      const className = attributeValue(node, "className") ?? "";
      const hidden =
        attributeValue(node, "aria-hidden") === "true" ||
        /(^|\s)sr-only(\s|$)/u.test(className);

      let childCovered: boolean;
      if (OPAQUE_ELEMENTS.has(name) || hidden) {
        childCovered = true;
      } else if (isCustomComponent(name)) {
        childCovered = COVERING_COMPONENTS.has(name);
      } else {
        childCovered = covered;
      }

      for (const child of node.children) visit(child, childCovered);
      return;
    }

    if (ts.isJsxFragment(node)) {
      for (const child of node.children) visit(child, covered);
      return;
    }

    if (ts.isJsxText(node)) {
      const text = node.text.replace(/\s+/gu, " ").trim();
      if (
        !covered &&
        text.length > 0 &&
        !DIGITS.test(text) &&
        KANJI_RUN.test(text)
      ) {
        const line =
          sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile))
            .line + 1;
        violations.push({ path: filePath, line, text });
      }
      return;
    }

    ts.forEachChild(node, (child) => visit(child, covered));
  };

  visit(sourceFile, false);
  return violations;
}

describe("ルビ被覆の契約", () => {
  it("ホスト要素直下の裸の漢字テキストを残さない", () => {
    const violations = SOURCE_ROOTS.flatMap((root) =>
      listTsxFiles(path.resolve(process.cwd(), root)).flatMap((filePath) =>
        findViolations(
          path.relative(process.cwd(), filePath),
          readFileSync(filePath, "utf8"),
        ),
      ),
    );

    expect(violations).toEqual([]);
  });

  it("検査は裸の文字を検出し、ルビで包んだ文字を許す", () => {
    const bare = findViolations(
      "fixture.tsx",
      "export function Fixture() { return <p>神保町</p>; }",
    );
    expect(bare).toHaveLength(1);

    const wrapped = findViolations(
      "fixture.tsx",
      "export function Fixture() { return <RubyText><p>神保町</p></RubyText>; }",
    );
    expect(wrapped).toEqual([]);
  });
});
