import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import { renderInline } from "@/components/guide/GuideRender";
import type { GuideInline } from "@/lib/guide/types";

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

function renderNodes(nodes: GuideInline[]) {
  return render(<p>{renderInline(nodes)}</p>);
}

describe("renderInline", () => {
  it("文字をそのまま出す", () => {
    const { container } = renderNodes([{ type: "text", text: "本文です。" }]);

    expect(baseText(container.querySelector("p"))).toBe("本文です。");
  });

  it("素の文字にも辞書の語のルビを添える", () => {
    const { container } = renderNodes([
      { type: "text", text: "停留所を探す。" },
    ]);

    const ruby = container.querySelector("ruby");
    expect(ruby).not.toBeNull();
    expect(ruby?.querySelector("rt")?.textContent).toBe("ていりゅうじょ");
  });

  it("ルビをrubyとrtの構造で出す", () => {
    const { container } = renderNodes([
      { type: "ruby", text: "風", reading: "かざ" },
      { type: "text", text: "ぐるま" },
    ]);

    const ruby = container.querySelector("ruby");
    expect(ruby).not.toBeNull();
    expect(ruby?.textContent).toBe("風かざ");
    expect(ruby?.querySelector("rt")?.textContent).toBe("かざ");
    expect(container.querySelectorAll("ruby")).toHaveLength(1);
    expect(ruby?.querySelector("rt")).toHaveAttribute("aria-hidden", "true");
  });

  it("強調をstrongにする", () => {
    const { container } = renderNodes([
      { type: "strong", children: [{ type: "text", text: "料金：" }] },
    ]);

    const strong = container.querySelector("strong");
    expect(strong).not.toBeNull();
    expect(baseText(strong)).toBe("料金：");
  });

  it("斜体をemにする", () => {
    const { container } = renderNodes([
      { type: "emphasis", children: [{ type: "text", text: "注記" }] },
    ]);

    expect(baseText(container.querySelector("em"))).toBe("注記");
  });

  it("サイト内のリンクをアプリ内の遷移にする", () => {
    const { container } = renderNodes([
      {
        type: "link",
        url: "/locations",
        children: [{ type: "text", text: "場所を探す" }],
      },
    ]);

    const link = screen.getByRole("link", { name: "場所を探す" });
    expect(link).toHaveAttribute("href", "/locations");
    expect(link).not.toHaveAttribute("target");
    expect(container.querySelector("a")?.className).toContain("link");
  });

  it("サイト外のリンクを新しいタブで開き、参照元を切り離す", () => {
    renderNodes([
      {
        type: "link",
        url: "https://www.city.chiyoda.lg.jp/",
        children: [{ type: "text", text: "千代田区公式サイト" }],
      },
    ]);

    const link = screen.getByRole("link", { name: "千代田区公式サイト" });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("改行をbrにする", () => {
    const { container } = renderNodes([
      { type: "text", text: "前" },
      { type: "break" },
      { type: "text", text: "後" },
    ]);

    expect(container.querySelector("br")).not.toBeNull();
  });
});
