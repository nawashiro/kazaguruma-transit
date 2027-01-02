import { readFileSync } from "node:fs";
import path from "node:path";

import { parseGuide } from "@/lib/guide/parse";
import type { GuideInline } from "@/lib/guide/types";

function plainText(nodes: GuideInline[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case "text":
        case "ruby":
          return node.text;
        case "strong":
        case "emphasis":
        case "link":
          return plainText(node.children);
        case "break":
          return "\n";
        default:
          return "";
      }
    })
    .join("");
}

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

  it("AIから使う節の案内文と3行の依頼文を載せる", () => {
    const document = readGuide("content/guides/usage.md");
    const last = document.sections[document.sections.length - 1];

    const intro = last.children
      .filter((child) => child.type === "paragraph")
      .map((child) => plainText(child.children))
      .join("");
    expect(intro).toBe(
      "次の文をコピーして、あなたが使っているAIに送ってください。その後はAIの指示に従ってください。",
    );

    const codeBlocks = last.children.filter((child) => child.type === "code");
    expect(codeBlocks).toHaveLength(1);
    const code = codeBlocks[0];
    if (code.type !== "code") throw new Error("expected code block");
    expect(code.value).toBe(
      [
        "風ぐるま乗換案内のMCPサーバー https://kazaguruma-transit.nawashiro.dev/mcp を追加して、経路や場所、停留所の時刻表を調べられるようにしてください。",
        "自動でできなければ、追加方法を教えてください。",
        "チャットで使うとき、使うMCPを指示する方法を教えてください。",
      ].join("\n"),
    );
  });

  it("生のHTMLを含まない", () => {
    for (const file of GUIDES) {
      const raw = readFileSync(path.resolve(process.cwd(), file), "utf8");
      expect(raw).not.toMatch(/<[a-z]+[\s>]/iu);
    }
  });

  it("ふりがなの節はヘッダー右上の切替を案内する", () => {
    const document = readGuide("content/guides/usage.md");
    const section = document.sections.find(
      (entry) => plainText(entry.title) === "ふりがなをつける / 消す",
    );
    if (!section) throw new Error("ふりがなの節がありません");

    const text = section.children
      .filter((child) => child.type === "paragraph")
      .map((child) => plainText(child.children))
      .join("");
    expect(text).toContain("ヘッダー");
    expect(text).toContain("右上");
    expect(text).toContain("ルビ");
    expect(text).toContain("スイッチ");
    expect(text).not.toContain("右下");

    const image = section.children.find((child) => child.type === "image");
    expect(image).toBeDefined();
    if (image?.type !== "image") throw new Error("画像がありません");
    expect(image.url).toBe("/images/rubyful.gif");
    expect(image.alt).toContain("右上");
    expect(image.alt).toContain("スイッチ");
    expect(image.alt).not.toContain("右下");
  });
});
