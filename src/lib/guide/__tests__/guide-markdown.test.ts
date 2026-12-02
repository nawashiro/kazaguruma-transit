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

  it("生のHTMLを含まない", () => {
    for (const file of GUIDES) {
      const raw = readFileSync(path.resolve(process.cwd(), file), "utf8");
      expect(raw).not.toMatch(/<[a-z]+[\s>]/iu);
    }
  });
});
