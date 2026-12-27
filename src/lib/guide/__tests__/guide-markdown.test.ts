import { readFileSync } from "node:fs";
import path from "node:path";

import { parseGuide } from "@/lib/guide/parse";

const OLD_ANCHORS = [
  "basic-usage",
  "origin-selection",
  "destination-selection",
  "install-app",
  "rubyful-button",
  "what-is",
  "how-to-ride",
  "how-to-ride-with-wheelchair",
  "about-site",
  "about-me",
  "payment",
];

const GUIDES = [
  "content/guides/usage.md",
  "content/guides/beginners-guide.md",
];

function readGuide(file: string) {
  const raw = readFileSync(path.resolve(process.cwd(), file), "utf8");
  return parseGuide(raw, { source: file });
}

describe("案内ページの本文", () => {
  it("旧来のアンカーを引き継がない", () => {
    const anchors = GUIDES.flatMap((file) =>
      readGuide(file).sections.map((section) => section.anchor),
    );

    for (const old of OLD_ANCHORS) {
      expect(anchors).not.toContain(old);
    }
  });

  it("アンカーが重複しない", () => {
    for (const file of GUIDES) {
      const anchors = readGuide(file).sections.map((section) => section.anchor);
      expect(new Set(anchors).size).toBe(anchors.length);
    }
  });

  it("目次が節と同じアンカーを指す", () => {
    for (const file of GUIDES) {
      const document = readGuide(file);
      expect(document.toc.map((entry) => entry.anchor)).toEqual(
        document.sections.map((section) => section.anchor),
      );
    }
  });

  it("使い方ページの末尾にAIから使う節があり、依頼文をコードブロックで載せる", () => {
    const document = readGuide("content/guides/usage.md");
    const last = document.sections[document.sections.length - 1];

    expect(document.toc[document.toc.length - 1]).toEqual({
      anchor: last.anchor,
      label: "AIから使う",
    });
    const codeBlocks = last.children.filter((child) => child.type === "code");
    expect(codeBlocks).toHaveLength(1);
    const code = codeBlocks[0];
    if (code.type !== "code") throw new Error("expected code block");
    expect(code.value).toContain("https://kazaguruma-transit.nawashiro.dev/mcp");
    expect(code.value).toContain("追加して");
    expect(last.children.some((child) => child.type === "image")).toBe(false);
  });

  it("生のHTMLを含まない", () => {
    for (const file of GUIDES) {
      const raw = readFileSync(path.resolve(process.cwd(), file), "utf8");
      expect(raw).not.toMatch(/<[a-z]+[\s>]/iu);
    }
  });
});
