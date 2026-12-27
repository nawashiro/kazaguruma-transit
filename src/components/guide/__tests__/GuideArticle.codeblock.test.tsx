import { act, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import GuideArticle from "@/components/guide/GuideArticle";
import type { GuideImageDimensions } from "@/components/guide/GuideRender";
import { parseGuide } from "@/lib/guide/parse";

const NO_IMAGES = new Map<string, GuideImageDimensions>();
const PROMPT = [
  "風ぐるま乗換案内のMCPサーバー https://kazaguruma-transit.nawashiro.dev/mcp を追加して",
  "自動でできなければ、追加方法を教えてください。",
].join("\n");

const MARKDOWN = `---
title: 使いかた
description: 説明
---

## AIから使う

次の文をそのままAIに送ってください。

\`\`\`text
風ぐるま乗換案内のMCPサーバー https://kazaguruma-transit.nawashiro.dev/mcp を追加して
自動でできなければ、追加方法を教えてください。
\`\`\`
`;

function renderGuide(markdown = MARKDOWN) {
  const document = parseGuide(markdown, { source: "usage.md" });
  return render(<GuideArticle document={document} images={NO_IMAGES} />);
}

async function clickCopy(button: HTMLElement) {
  await act(async () => {
    fireEvent.click(button);
    await Promise.resolve();
  });
}

describe("GuideArticle のコードブロック", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("コードブロックをpreとcodeで原文のまま描く", () => {
    const { container } = renderGuide();

    const pre = container.querySelector("pre");
    expect(pre).not.toBeNull();
    const code = pre?.querySelector("code");
    expect(code).not.toBeNull();
    expect(code?.textContent).toBe(PROMPT);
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

  it("文面をコピーするボタンに読み上げ名と44px以上の操作領域を持たせる", () => {
    renderGuide();

    const button = screen.getByRole("button", { name: "文面をコピー" });
    expect(button).toHaveClass(
      "inline-flex",
      "items-center",
      "justify-center",
      "min-h-[44px]",
      "min-w-[44px]",
    );
    expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("ボタンを押すと改行を含む原文全体をコピーし、完了を通知する", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    renderGuide();

    const button = screen.getByRole("button", { name: "文面をコピー" });
    await clickCopy(button);

    expect(writeText).toHaveBeenCalledWith(PROMPT);
    expect(screen.getByRole("button", { name: "コピーしました" })).toBe(button);
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveTextContent("コピーしました");
  });

  it("書き込みに失敗すると、コピーできなかったことを通知する", async () => {
    const writeText = jest
      .fn()
      .mockRejectedValue(new Error("clipboard unavailable"));
    Object.assign(navigator, { clipboard: { writeText } });
    renderGuide();

    await clickCopy(screen.getByRole("button", { name: "文面をコピー" }));

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("コピーできませんでした");
    expect(screen.getByRole("button", { name: "文面をコピー" })).toBeTruthy();
  });

  it("通知から2秒が過ぎると読み上げ名と通知を元に戻す", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    renderGuide();

    await clickCopy(screen.getByRole("button", { name: "文面をコピー" }));
    expect(screen.getByRole("status")).toHaveTextContent("コピーしました");

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(screen.getByRole("button", { name: "文面をコピー" })).toBeTruthy();
    expect(screen.getByRole("status")).toHaveTextContent("");
  });

  it("コピーボタンをコードブロックの右上に重ね、文字が潜らない右余白を取る", () => {
    const { container } = renderGuide();

    const button = screen.getByRole("button", { name: "文面をコピー" });
    const pre = container.querySelector("pre") as HTMLElement;
    expect(button).toHaveClass("absolute", "top-2", "right-2");
    expect(button.parentElement).toHaveClass("relative");
    expect(button.parentElement?.querySelector("pre")).toBe(pre);
    expect(pre.className).toContain("pr-16");
  });

  it("ボタンがあってもコードブロックの文字を選択できる", () => {
    renderGuide();

    const code = document.querySelector("code") as HTMLElement;
    expect(code).not.toHaveAttribute("aria-hidden", "true");
    expect(code.style.userSelect === "none").toBe(false);
    expect(code.closest("pre")?.querySelector("button")).toBeNull();
  });
});
