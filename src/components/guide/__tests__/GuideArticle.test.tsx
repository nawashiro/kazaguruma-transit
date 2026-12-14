import { render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";

import GuideArticle from "@/components/guide/GuideArticle";
import type { GuideImageDimensions } from "@/components/guide/GuideRender";
import { parseGuide } from "@/lib/guide/parse";

const SOURCE = `---
title: {風|かざ}ぐるま乗換案内の使いかた
description: かんたんに千代田区内を移動するために
---

## 基本的な使いかた

最初の本文です。

## 二番目の節

二番目の本文です。
`;

const NO_IMAGES = new Map<string, GuideImageDimensions>();

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

function deepestMatches(root: ParentNode, text: string): Element[] {
  const matches = [...root.querySelectorAll("*")].filter(
    (element) => baseText(element) === text,
  );
  return matches.filter(
    (element) =>
      !matches.some(
        (other) => other !== element && element.contains(other),
      ),
  );
}

function findText(root: ParentNode, text: string): Element | null {
  return (
    [...root.querySelectorAll("*")].find(
      (element) => baseText(element) === text,
    ) ?? null
  );
}

function renderGuide(
  markdown = SOURCE,
  images: ReadonlyMap<string, GuideImageDimensions> = NO_IMAGES,
) {
  const document = parseGuide(markdown, { source: "usage.md" });
  return render(<GuideArticle document={document} images={images} />);
}

describe("GuideArticle", () => {
  it("節の中の小見出し、リスト、画像を組む", () => {
    const markdown = `---
title: 使いかた
description: 説明
---

## 節

### 小見出し

- 項目1
- 項目2

![写真](/generated/guide/photo.webp)
`;
    renderGuide(
      markdown,
      new Map([["/generated/guide/photo.webp", { width: 640, height: 480 }]]),
    );

    const heading = screen.getByRole("heading", { level: 3, name: "小見出し" });
    const section = heading.closest("section");
    if (!(section instanceof HTMLElement)) {
      throw new Error("expected the subheading inside a section card");
    }
    expect(
      within(section)
        .getAllByRole("listitem")
        .map((item) => baseText(item)),
    ).toEqual(["項目1", "項目2"]);
    const image = screen.getByRole("img", { name: "写真" });
    expect(image).toHaveAttribute("src", "/generated/guide/photo.webp");
    expect(image).toHaveAttribute("width", "640");
    expect(image).toHaveAttribute("height", "480");
  });

  it("節をカードとして表示し、見出しの文字をタイトルにする", () => {
    renderGuide();

    const firstTitle = screen.getByRole("heading", {
      level: 2,
      name: "基本的な使いかた",
    });
    const card = firstTitle.closest("section");
    expect(card).not.toBeNull();
    expect(findText(card as HTMLElement, "最初の本文です。")).not.toBeNull();
  });

  it("見出しの文字を節のタイトルとして1回だけ出す", () => {
    renderGuide();

    const firstTitle = screen.getByRole("heading", {
      level: 2,
      name: "基本的な使いかた",
    });
    const card = firstTitle.closest("section") as HTMLElement;
    expect(deepestMatches(card, "基本的な使いかた")).toHaveLength(1);
  });

  it("目次を先頭に置き、深度2見出しだけを並べる", () => {
    renderGuide();

    const tocHeading = screen.getByRole("heading", { level: 2, name: "目次" });
    const tocCard = tocHeading.closest("section");
    const links = within(tocCard as HTMLElement).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "#基本的な使いかた",
      "#二番目の節",
    ]);
    expect(links.map((link) => baseText(link))).toEqual([
      "基本的な使いかた",
      "二番目の節",
    ]);
  });

  it("目次の項目にも見出しのルビを出す", () => {
    const markdown = `---
title: 使いかた
description: 説明
---

## {風|かざ}ぐるまってなに？

本文です。
`;
    renderGuide(markdown);

    const tocHeading = screen.getByRole("heading", { level: 2, name: "目次" });
    const tocCard = tocHeading.closest("section") as HTMLElement;
    const link = within(tocCard).getByRole("link", {
      name: /風ぐるまってなに/,
    });
    const rt = link.querySelector("ruby rt");
    expect(rt?.textContent).toBe("かざ");
  });

  it("目次を本文より前に置く", () => {
    const { container } = renderGuide();

    const cards = container.querySelectorAll("section");
    expect(baseText(cards[0].querySelector("h2"))).toBe("目次");
    expect(baseText(cards[1].querySelector("h2"))).toBe("基本的な使いかた");
  });

  it("節の見出しにアンカーのidを付ける", () => {
    const { container } = renderGuide();

    expect(container.querySelector("#基本的な使いかた")).not.toBeNull();
    expect(container.querySelector("#二番目の節")).not.toBeNull();
  });

  it("ルビを含む見出しの目次は、ルビを展開した文字でアンカーを指す", () => {
    renderGuide(`---
title: 見出し
description: 説明
---

## {風|かざ}ぐるまってなに？

本文です。
`);

    const link = screen.getByRole("link", { name: "風ぐるまってなに？" });
    expect(link).toHaveAttribute("href", "#風ぐるまってなに");
  });

  it("見出しのルビはルビとして表示する", () => {
    const { container } = renderGuide(`---
title: 見出し
description: 説明
---

## {風|かざ}ぐるまってなに？

本文です。
`);

    const heading = container.querySelector("#風ぐるまってなに") as HTMLElement;
    const ruby = heading.querySelector("ruby");
    expect(ruby).not.toBeNull();
    expect(ruby?.textContent).toBe("風かざ");
  });
});
