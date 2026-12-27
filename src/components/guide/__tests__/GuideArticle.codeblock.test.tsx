import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import GuideArticle from "@/components/guide/GuideArticle";
import type { GuideImageDimensions } from "@/components/guide/GuideRender";
import { parseGuide } from "@/lib/guide/parse";

const NO_IMAGES = new Map<string, GuideImageDimensions>();

const MARKDOWN = `---
title: 使いかた
description: 説明
---

## AIから使う

次の文をそのままAIに送ってください。

\`\`\`text
風ぐるま乗換案内のMCPサーバー https://kazaguruma-transit.nawashiro.dev/mcp を追加して
\`\`\`
`;

function renderGuide(markdown = MARKDOWN) {
  const document = parseGuide(markdown, { source: "usage.md" });
  return render(<GuideArticle document={document} images={NO_IMAGES} />);
}

describe("GuideArticle のコードブロック", () => {
  it("コードブロックをpreとcodeで原文のまま描く", () => {
    const { container } = renderGuide();

    const pre = container.querySelector("pre");
    expect(pre).not.toBeNull();
    const code = pre?.querySelector("code");
    expect(code).not.toBeNull();
    expect(code?.textContent).toBe(
      "風ぐるま乗換案内のMCPサーバー https://kazaguruma-transit.nawashiro.dev/mcp を追加して",
    );
  });

  it("コードブロックを折り返し、フォーカス可能なスクロール領域を作らない", () => {
    const { container } = renderGuide();

    const pre = container.querySelector("pre") as HTMLElement;
    expect(pre.className).toContain("whitespace-pre-wrap");
    expect(pre.className).toContain("break-words");
    expect(pre).not.toHaveAttribute("tabindex");
    expect(container.querySelector("textarea")).toBeNull();
  });

  it("コードブロックの文字サイズを16px以上にする", () => {
    const { container } = renderGuide();

    const pre = container.querySelector("pre") as HTMLElement;
    const code = pre.querySelector("code") as HTMLElement;
    expect(pre.className).toContain("text-base");
    expect(code.className).toContain("text-base");
    expect(code.className).not.toMatch(/\btext-(xs|sm)\b/);
  });

  it("コードブロックの中の記法を解釈せず、文字のまま表示する", () => {
    const { container } = renderGuide(`---
title: 使いかた
description: 説明
---

## 節

\`\`\`text
{風|かざ} **強調** [リンク](https://example.com)
\`\`\`
`);

    const code = container.querySelector("code");
    expect(code?.textContent).toBe(
      "{風|かざ} **強調** [リンク](https://example.com)",
    );
    expect(code?.querySelector("ruby")).toBeNull();
    expect(code?.querySelector("strong")).toBeNull();
    expect(code?.querySelector("a")).toBeNull();
  });

  it("コピー用のボタンを付けず、選択できる通常のテキストにする", () => {
    renderGuide();

    expect(screen.queryByRole("button", { name: /コピー/u })).toBeNull();
    const code = document.querySelector("code") as HTMLElement;
    expect(code).not.toHaveAttribute("aria-hidden", "true");
    expect(code.style.userSelect === "none").toBe(false);
  });
});
