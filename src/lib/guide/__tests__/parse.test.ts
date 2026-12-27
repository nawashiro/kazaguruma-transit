import { parseGuide } from "@/lib/guide/parse";

const FRONTMATTER = `---
title: {風|かざ}ぐるま乗換案内の使いかた
description: かんたんに千代田区内を移動するために
---
`;

describe("parseGuide", () => {
  it("frontmatterのtitleとdescriptionを読む", () => {
    const document = parseGuide(
      `${FRONTMATTER}
## 基本的な使いかた

本文です。
`,
      { source: "usage.md" },
    );

    expect(document.title).toEqual([
      { type: "ruby", text: "風", reading: "かざ" },
      { type: "text", text: "ぐるま乗換案内の使いかた" },
    ]);
    expect(document.description).toEqual([
      { type: "text", text: "かんたんに千代田区内を移動するために" },
    ]);
  });

  it("深度2見出しで節を切り、目次の項目を作る", () => {
    const document = parseGuide(
      `${FRONTMATTER}
## 最初の節

最初の本文。

## 二番目の節

二番目の本文。
`,
      { source: "usage.md" },
    );

    expect(document.sections.map((section) => section.anchor)).toEqual([
      "最初の節",
      "二番目の節",
    ]);
    expect(document.toc).toEqual([
      { anchor: "最初の節", label: "最初の節" },
      { anchor: "二番目の節", label: "二番目の節" },
    ]);
    expect(document.sections[0].children).toHaveLength(1);
    expect(document.sections[0].children[0].type).toBe("paragraph");
  });

  it("深度3の見出しは節を切らず、目次にも載せない", () => {
    const document = parseGuide(
      `${FRONTMATTER}
## 節

### 小見出し

本文。
`,
      { source: "usage.md" },
    );

    expect(document.sections).toHaveLength(1);
    expect(document.toc).toHaveLength(1);
    expect(document.sections[0].children[0].type).toBe("heading");
  });

  it("最初の深度2見出しより前の本文をエラーにする", () => {
    expect(() =>
      parseGuide(
        `${FRONTMATTER}
見出しより前の本文。

## 節

本文。
`,
        { source: "usage.md" },
      ),
    ).toThrow(/見出しより前/u);
  });

  it("フェンス付きコードブロックを原文のまま読む", () => {
    const document = parseGuide(
      `${FRONTMATTER}
## 節

\`\`\`
風ぐるま乗換案内のMCPサーバー https://example.com/mcp を追加して
\`\`\`
`,
      { source: "usage.md" },
    );

    expect(document.sections[0].children).toEqual([
      {
        type: "code",
        value: "風ぐるま乗換案内のMCPサーバー https://example.com/mcp を追加して",
      },
    ]);
  });

  it("コードブロックに言語を書くとlangに残す", () => {
    const document = parseGuide(
      `${FRONTMATTER}
## 節

\`\`\`bash
echo hi
\`\`\`
`,
      { source: "usage.md" },
    );

    expect(document.sections[0].children[0]).toEqual({
      type: "code",
      lang: "bash",
      value: "echo hi",
    });
  });

  it("コードブロックの中のルビ・強調・リンクを解釈しない", () => {
    const document = parseGuide(
      `${FRONTMATTER}
## 節

\`\`\`text
{風|かざ} **強調** [リンク](https://example.com) <strong>html</strong>
\`\`\`
`,
      { source: "usage.md" },
    );

    expect(document.sections[0].children).toEqual([
      {
        type: "code",
        lang: "text",
        value:
          "{風|かざ} **強調** [リンク](https://example.com) <strong>html</strong>",
      },
    ]);
  });

  it("インラインコードは引き続きエラーにする", () => {
    expect(() =>
      parseGuide(
        `${FRONTMATTER}
## 節

\`inline\` を含む文
`,
        { source: "usage.md" },
      ),
    ).toThrow(/inlineCode/u);
  });

  it("引用と脚注は引き続きエラーにする", () => {
    expect(() =>
      parseGuide(
        `${FRONTMATTER}
## 節

> 引用
`,
        { source: "usage.md" },
      ),
    ).toThrow(/blockquote/u);
    expect(() =>
      parseGuide(
        `${FRONTMATTER}
## 節

脚注[^1]

[^1]: 脚注の本文
`,
        { source: "usage.md" },
      ),
    ).toThrow(/footnote|linkReference/u);
  });

  it("表の記法は引き続き文字として残す", () => {
    const document = parseGuide(
      `${FRONTMATTER}
## 節

| 列 | 列 |
| --- | --- |
| 値 | 値 |
`,
      { source: "usage.md" },
    );

    expect(document.sections[0].children[0]).toMatchObject({
      type: "paragraph",
      children: [
        { type: "text", text: "| 列 | 列 |\n| --- | --- |\n| 値 | 値 |" },
      ],
    });
  });

  it("表は表にならず、文字として残る", () => {
    const document = parseGuide(
      `${FRONTMATTER}
## 節

| 列 | 列 |
| --- | --- |
| 値 | 値 |
`,
      { source: "usage.md" },
    );

    const paragraph = document.sections[0].children[0];
    expect(paragraph.type).toBe("paragraph");
    expect(paragraph).toMatchObject({
      children: [
        {
          type: "text",
          text: "| 列 | 列 |\n| --- | --- |\n| 値 | 値 |",
        },
      ],
    });
  });

  it("htmlノードを文字として残す", () => {
    const document = parseGuide(
      `${FRONTMATTER}
## 節

<strong>強調</strong>
`,
      { source: "usage.md" },
    );

    const paragraph = document.sections[0].children[0];
    expect(paragraph.type).toBe("paragraph");
    expect(paragraph).toMatchObject({
      children: [{ type: "text", text: "<strong>強調</strong>" }],
    });
  });

  it("エラーにファイル名を含める", () => {
    expect(() =>
      parseGuide(
        `${FRONTMATTER}
## 節

\`inline\`
`,
        { source: "content/guides/usage.md" },
      ),
    ).toThrow(/content\/guides\/usage\.md/u);
  });

  it("frontmatterにtitleが無ければエラーにする", () => {
    expect(() =>
      parseGuide(`---\ndescription: 説明\n---\n\n## 節\n\n本文。\n`, {
        source: "usage.md",
      }),
    ).toThrow(/title/u);
  });

  it("リストと画像とリンクをノードとして残す", () => {
    const document = parseGuide(
      `${FRONTMATTER}
## 節

![代替文字](/images/route.gif)

- 一つ目
- 二つ目

[場所を探す](/locations)
`,
      { source: "usage.md" },
    );

    const types = document.sections[0].children.map((child) => child.type);
    expect(types).toEqual(["image", "list", "paragraph"]);
    expect(document.sections[0].children[0]).toMatchObject({
      type: "image",
      url: "/images/route.gif",
      alt: "代替文字",
    });
  });
});
