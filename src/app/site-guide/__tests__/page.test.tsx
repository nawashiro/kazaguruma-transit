import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import SiteGuidePage, { metadata } from "../page";

const mockLoadKoFiUsername = jest.fn<string | null, []>();

jest.mock("@/lib/config/ko-fi-funding", () => ({
  loadKoFiUsername: () => mockLoadKoFiUsername(),
}));

const INTERNAL_LINKS = [
  { name: "意見交換", href: "/discussions" },
  { name: "サイトの使い方", href: "/usage" },
  { name: "設定", href: "/settings" },
  { name: "受賞", href: "/award" },
  { name: "ライセンス", href: "/license" },
] as const;

const EXTERNAL_LINKS = [
  {
    name: "更新情報",
    href: "https://github.com/nawashiro/kazaguruma-transit/releases",
  },
  {
    name: "利用規約",
    href: "https://halved-hamster-4a1.notion.site/1cf78db44c3d80019017cfc156b181e3",
  },
  {
    name: "プライバシーポリシー",
    href: "https://halved-hamster-4a1.notion.site/1cf78db44c3d80b2a6d4d045e850407c",
  },
  {
    name: "クッキーポリシー",
    href: "https://halved-hamster-4a1.notion.site/1cf78db44c3d80d0ba82d66f451b9ff1",
  },
] as const;

function renderPage() {
  return render(<SiteGuidePage />);
}

describe("サイト案内ページ", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLoadKoFiUsername.mockReturnValue(null);
  });

  it("サイト案内の見出しと分類された移動先を表示する", () => {
    const { container } = renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "サイト案内" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "参加する" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "このサイトを使う" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "サイトについて" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "規約" }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll("section")).toHaveLength(4);
  });

  it("サイト内の移動先は同じタブで開き、サイト外の移動先は新しいタブで開く", () => {
    renderPage();

    for (const link of INTERNAL_LINKS) {
      const element = screen.getByRole("link", { name: link.name });
      expect(element).toHaveAttribute("href", link.href);
      expect(element).not.toHaveAttribute("target");
    }

    for (const link of EXTERNAL_LINKS) {
      const element = screen.getByRole("link", { name: link.name });
      expect(element).toHaveAttribute("href", link.href);
      expect(element).toHaveAttribute("target", "_blank");
      expect(element.getAttribute("rel")).toContain("noopener");
      expect(element.getAttribute("rel")).toContain("noreferrer");
    }
  });

  it("開発者支援が設定されているときだけ支援リンクを置く", () => {
    mockLoadKoFiUsername.mockReturnValue("nawashiro");
    const { container } = renderPage();

    const link = screen.getByRole("link", { name: "開発者を支援する" });
    expect(link).toHaveAttribute("href", "https://ko-fi.com/nawashiro/");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(link.getAttribute("rel")).toContain("noreferrer");
    expect(
      screen.getByRole("heading", { level: 2, name: "開発者を支援する" }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll("section")).toHaveLength(5);
  });

  it("開発者支援が設定されていないときは支援リンクとまとまりを表示しない", () => {
    const { container } = renderPage();

    expect(
      screen.queryByRole("link", { name: "開発者を支援する" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { level: 2, name: "開発者を支援する" }),
    ).not.toBeInTheDocument();
    expect(container.querySelectorAll("section")).toHaveLength(4);
  });

  it("案内ページの本文や画像を複製せず、リンクと見出しだけを置く", () => {
    const { container } = renderPage();

    expect(container.querySelector("p")).toBeNull();
    expect(container.querySelector("article")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(screen.queryByText(/目的地を選択/)).not.toBeInTheDocument();
  });

  it("認証を要求せず、案内の本文を読み込まないサーバーページである", () => {
    const source = readFileSync(
      path.resolve(process.cwd(), "src/app/site-guide/page.tsx"),
      "utf8",
    );

    expect(source).not.toMatch(/\buse client\b/);
    expect(source).not.toContain("readGuide");
    expect(source).not.toContain("GuideArticle");
    expect(source).not.toContain("useAuth");
    expect(source).not.toContain("/login");
  });

  it("metadataは自分自身を指し、インデックスを許可する", () => {
    expect(metadata.alternates?.canonical).toBe("/site-guide");
    expect(metadata.openGraph?.url).toBe("/site-guide");
    expect(metadata.robots).toBeUndefined();
  });
});
