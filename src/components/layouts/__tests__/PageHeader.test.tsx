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
    expect(heading).not.toHaveClass("text-center");
    expect(header?.querySelector('[data-testid="page-symbol"]')).toBeNull();
    expect(header?.querySelector("p.font-semibold")).toHaveTextContent("補足");
    expect(baseText(header?.querySelector("p.whitespace-pre-line") ?? null)).toBe(
      "ページの説明",
    );
  });

  it("シンボルをh1の上に中央揃えで置き、h1だけを中央揃えにする", () => {
    render(
      <PageHeader
        title="風ぐるま乗換案内"
        description="ページの説明"
        symbol={<span data-testid="symbol" aria-hidden="true" />}
      />,
    );

    const heading = screen.getByRole("heading", {
      level: 1,
      name: "風ぐるま乗換案内",
    });
    const header = heading.closest("header");
    const symbol = header?.querySelector('[data-testid="page-symbol"]');
    const description = header?.querySelector("p.whitespace-pre-line");

    expect(symbol).not.toBeNull();
    expect(symbol).toHaveClass("flex", "justify-center");
    expect(symbol?.querySelector('[data-testid="symbol"]')).not.toBeNull();
    if (symbol === null || symbol === undefined) {
      throw new Error("シンボルがありません");
    }
    expect(
      symbol.compareDocumentPosition(heading) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(heading).toHaveClass("text-center");
    expect(header).not.toHaveClass("text-center");
    expect(description).not.toHaveClass("text-center");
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

  it("要素やフラグメントの説明文にもルビを組む", () => {
    const { container } = render(
      <PageHeader
        title="受賞について"
        description={
          <>
            「風ぐるま乗換案内」の取組が、行政課題解決賞を受賞しました。
          </>
        }
      />,
    );

    const description = container.querySelector("p.whitespace-pre-line");
    expect(description).not.toBeNull();

    const bases = Array.from(description?.querySelectorAll("ruby") ?? []).map(
      (ruby) => baseText(ruby),
    );

    expect(bases).toContain("乗換案内");
    expect(bases).toContain("取組");
    expect(bases).toContain("受賞");
  });

  it("パンくずを持たないときはnavを表示しない", () => {
    render(<PageHeader title="ページタイトル" />);

    expect(
      screen.queryByRole("navigation", { name: "パンくずリスト" }),
    ).not.toBeInTheDocument();
  });
});
