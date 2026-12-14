import { render, screen } from "@testing-library/react";
import Breadcrumbs, { type BreadcrumbItem } from "../Breadcrumbs";

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

describe("Breadcrumbs", () => {
  const items: BreadcrumbItem[] = [
    { label: "場所一覧", href: "/locations" },
    { label: "公園", href: "/locations/%E5%85%AC%E5%9C%92" },
    { label: "千代田公園" },
  ];

  it("パンくずリストをnav要素で示し、親階層をリンクで列挙する", () => {
    render(<Breadcrumbs items={items} />);

    const nav = screen.getByRole("navigation", { name: "パンくずリスト" });
    expect(nav).toHaveClass("breadcrumbs", "text-base");
    expect(screen.getByRole("link", { name: "場所一覧" })).toHaveAttribute(
      "href",
      "/locations",
    );
    expect(
      screen.getByRole("link", { name: "公園" }),
    ).toHaveAttribute("href", "/locations/%E5%85%AC%E5%9C%92");
  });

  it("最終段を現在位置として示し、リンクにしない", () => {
    render(<Breadcrumbs items={items} />);

    const current = document.querySelector("[aria-current='page']");
    expect(current).not.toBeNull();
    expect(baseText(current)).toBe("千代田公園");
    expect(current?.closest("a")).toBeNull();
    expect(
      screen.queryByRole("link", { name: "千代田公園" }),
    ).not.toBeInTheDocument();
  });

  it("各ラベルの文字にルビを組み、nav自体にはルビの対象を付けない", () => {
    render(<Breadcrumbs items={items} />);

    const nav = screen.getByRole("navigation", { name: "パンくずリスト" });
    expect(nav).not.toHaveClass("ruby-text");

    for (const label of ["場所一覧", "公園"]) {
      const link = screen.getByRole("link", { name: label });
      expect(link.querySelector("ruby")).not.toBeNull();
      expect(link.querySelector("rt")).toHaveAttribute("aria-hidden", "true");
      expect(baseText(link)).toBe(label);
    }

    const current = document.querySelector("[aria-current='page']");
    expect(current?.querySelector("ruby")).not.toBeNull();
    expect(baseText(current)).toBe("千代田公園");
  });

  it("単一段のパンくずでも現在位置を示す", () => {
    render(<Breadcrumbs items={[{ label: "経路検索結果" }]} />);

    const nav = screen.getByRole("navigation", { name: "パンくずリスト" });
    const current = document.querySelector("[aria-current='page']");

    expect(current).not.toBeNull();
    expect(baseText(current)).toBe("経路検索結果");
    expect(nav.querySelectorAll("li")).toHaveLength(1);
  });
});
