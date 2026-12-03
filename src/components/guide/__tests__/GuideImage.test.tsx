import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import { GuideImage } from "@/components/guide/GuideRender";

describe("GuideImage", () => {
  it("実寸を幅と高さに渡す", () => {
    render(
      <GuideImage src="/images/route.gif" alt="ルートをさがす操作" width={300} height={533} />,
    );

    const image = screen.getByRole("img", { name: "ルートをさがす操作" });
    expect(image).toHaveAttribute("width", "300");
    expect(image).toHaveAttribute("height", "533");
  });

  it("表示幅を300pxで止め、縦横比を保つ", () => {
    render(
      <GuideImage src="/images/locations.gif" alt="場所をさがす操作" width={300} height={533} />,
    );

    const image = screen.getByRole("img", { name: "場所をさがす操作" });
    expect(image.className).toContain("h-auto");
    expect(image.className).toContain("w-full");
    expect(image.className).toContain("max-w-[300px]");
  });

  it("実寸の縦横比をそのまま渡す", () => {
    render(
      <GuideImage src="/images/rubyful.gif" alt="ルビフルボタンの操作" width={608} height={1080} />,
    );

    const image = screen.getByRole("img");
    expect(image).toHaveAttribute("width", "608");
    expect(image).toHaveAttribute("height", "1080");
  });

  it("GIFを最適化せずに配信する", () => {
    const { container } = render(
      <GuideImage src="/images/route.gif" alt="代替文字" width={300} height={533} />,
    );

    const image = container.querySelector("img");
    expect(image?.getAttribute("src")).toBe("/images/route.gif");
  });

  it("代替文字をそのまま渡す", () => {
    render(
      <GuideImage src="/images/route.gif" alt="ルビ付きの代替文字" width={300} height={533} />,
    );

    expect(screen.getByRole("img")).toHaveAttribute("alt", "ルビ付きの代替文字");
  });
});
