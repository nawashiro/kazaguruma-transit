import { render, screen } from "@testing-library/react";
import PageHeader from "../PageHeader";

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

describe("PageHeader", () => {
  it("ページタイトルと説明を左揃えの共通構造で表示する", () => {
    render(
      <PageHeader
        title="ページタイトル"
        description="ページの説明"
        eyebrow="補足"
      />,
    );

    const heading = screen.getByRole("heading", {
      level: 1,
      name: "ページタイトル",
    });
    const header = heading.closest("header");

    expect(header).not.toHaveClass("text-center");
    expect(heading).toHaveClass("text-3xl", "font-bold");
    expect(header?.querySelector("p.font-semibold")).toHaveTextContent("補足");
    expect(baseText(header?.querySelector("p.whitespace-pre-line") ?? null)).toBe(
      "ページの説明",
    );
  });

  it("public heading contract exposes exactly one level-one heading and optional description in a header", () => {
    render(<PageHeader title="公開ページ" description="公開ページの説明" />);

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0].tagName).toBe("H1");
    expect(
      baseText(headings[0].closest("header")?.querySelector("p") ?? null),
    ).toBe("公開ページの説明");
  });

  it("パンくずをh1より上に表示する", () => {
    render(
      <PageHeader
        title="場所の詳細"
        breadcrumbs={[
          { label: "場所一覧", href: "/locations" },
          { label: "場所の詳細" },
        ]}
      />,
    );

    const nav = screen.getByRole("navigation", { name: "パンくずリスト" });
    const heading = screen.getByRole("heading", {
      level: 1,
      name: "場所の詳細",
    });
    expect(
      nav.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("パンくずとh1の両方をルビの対象から分離し、見出しにはルビを保つ", () => {
    render(
      <PageHeader
        title="場所の詳細"
        description="説明"
        eyebrow="場所一覧"
        breadcrumbs={[
          { label: "場所一覧", href: "/locations" },
          { label: "場所の詳細" },
        ]}
      />,
    );

    const heading = screen.getByRole("heading", {
      level: 1,
      name: "場所の詳細",
    });
    const header = heading.closest("header");

    expect(header).not.toHaveClass("ruby-text");
    expect(
      screen
        .getByRole("navigation", { name: "パンくずリスト" })
        .closest(".ruby-text"),
    ).toBeNull();
    expect(heading.querySelector("ruby")).not.toBeNull();

    const eyebrow = header?.querySelector("p.font-semibold");
    expect(eyebrow?.querySelector("ruby")).not.toBeNull();
    expect(baseText(eyebrow ?? null)).toBe("場所一覧");

    const description = header?.querySelector("p.whitespace-pre-line");
    expect(description?.querySelector("ruby")).not.toBeNull();
    expect(baseText(description ?? null)).toBe("説明");
  });

  it("パンくずを持たないときはnavを表示しない", () => {
    render(<PageHeader title="ページタイトル" />);

    expect(
      screen.queryByRole("navigation", { name: "パンくずリスト" }),
    ).not.toBeInTheDocument();
  });
});
