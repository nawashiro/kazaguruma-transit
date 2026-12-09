import { render, screen } from "@testing-library/react";
import PageHeader from "../PageHeader";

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
    expect(screen.getByText("補足")).toBeInTheDocument();
    expect(screen.getByText("ページの説明")).toBeInTheDocument();
  });

  it("public heading contract exposes exactly one level-one heading and optional description in a header", () => {
    render(<PageHeader title="公開ページ" description="公開ページの説明" />);

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0].tagName).toBe("H1");
    expect(headings[0].closest("header")).toContainElement(
      screen.getByText("公開ページの説明"),
    );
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

  it("パンくずとh1の両方をRubyfulの対象から分離し、見出しにはルビを保つ", () => {
    render(
      <PageHeader
        title="場所の詳細"
        description="説明"
        eyebrow="補足"
        breadcrumbs={[
          { label: "場所一覧", href: "/locations" },
          { label: "場所の詳細" },
        ]}
      />,
    );

    const heading = screen.getByRole("heading", { level: 1, name: "場所の詳細" });
    const header = heading.closest("header");

    expect(header).not.toHaveClass("ruby-text");
    expect(screen.getByRole("navigation", { name: "パンくずリスト" }).closest(".ruby-text")).toBeNull();
    expect(heading).toHaveClass("ruby-text");
    expect(screen.getByText("補足")).toHaveClass("ruby-text");
    expect(screen.getByText("説明")).toHaveClass("ruby-text");
  });

  it("見出しのルビを外す指定では、見出しだけが対象外になり説明と補足はルビを保つ", () => {
    render(
      <PageHeader
        title="千代田区役所"
        description="説明"
        eyebrow="補足"
        titleRuby={false}
        breadcrumbs={[
          { label: "場所一覧", href: "/locations" },
          { label: "千代田区役所" },
        ]}
      />,
    );

    const heading = screen.getByRole("heading", {
      level: 1,
      name: "千代田区役所",
    });

    expect(heading).toHaveTextContent("千代田区役所");
    expect(heading).not.toHaveClass("ruby-text");
    expect(heading.closest(".ruby-text")).toBeNull();
    expect(screen.getByText("説明")).toHaveClass("ruby-text");
    expect(screen.getByText("補足")).toHaveClass("ruby-text");
  });

  it("パンくずを持たないときはnavを表示しない", () => {
    render(<PageHeader title="ページタイトル" />);

    expect(
      screen.queryByRole("navigation", { name: "パンくずリスト" }),
    ).not.toBeInTheDocument();
  });
});
