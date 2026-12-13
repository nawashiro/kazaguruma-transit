import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import AwardPage from "../page";

describe("AwardPage", () => {
  it("受賞ページは専用award-dataをimportしない", () => {
    const awardPageSource = readFileSync(
      resolve(__dirname, "../page.tsx"),
      "utf8",
    );

    expect(awardPageSource).not.toMatch(
      /from\s+["']@\/lib\/award\/award-data["']/,
    );
  });

  it("受賞ページ専用のaward-dataモジュールを持たない", () => {
    expect(
      existsSync(resolve(__dirname, "../../../lib/award/award-data.ts")),
    ).toBe(false);
  });

  it("受賞内容と公式な確認先を表示する", () => {
    render(<AwardPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "受賞について" }),
    ).toBeInTheDocument();
    expect(screen.getByText("行政課題解決賞")).toBeInTheDocument();
    expect(screen.getByText("サービス開発部門 ファイナリスト")).toBeInTheDocument();
    expect(screen.getByText("2025年10月25日")).toBeInTheDocument();
    expect(
      screen.getByText("東京都デジタルサービス局（都知事杯オープンデータ・ハッカソン運営事務局）"),
    ).toBeInTheDocument();

    const projectLink = screen.getByRole("link", { name: /東京都の作品紹介を見る/ });
    expect(projectLink).not.toHaveClass("ruby-text");
    expect(projectLink.querySelector("span.ruby-text")).not.toBeNull();
    expect(projectLink).toHaveAttribute(
      "href",
      "https://odhackathon.metro.tokyo.lg.jp/collection/54/?year=2025",
    );

    const badgeLink = screen.getByRole("link", { name: "オープンバッジを確認する" });
    expect(badgeLink).not.toHaveClass("ruby-text");
    expect(badgeLink.querySelector("span.ruby-text")).not.toBeNull();
    expect(badgeLink).toHaveAttribute(
      "href",
      "https://www.openbadge-global.com/ns/portal/openbadge/public/assertions/detail/RWRseGxrR0NmM0Q5QnAwdTdjeHFHdz09",
    );
  });

  it("説明の風ぐるまを、風だけの既存ルビで表示する", () => {
    const { container } = render(<AwardPage />);

    const ruby = container.querySelector("p.ruby-text ruby");
    expect(ruby?.querySelector("rt")).toHaveTextContent("かざ");
    expect(ruby?.textContent).toBe("風かざ");
  });

  it("見出しを直接ルビ対象にし、低コントラストなテーマ色を使わない", () => {
    const { container } = render(<AwardPage />);

    for (const heading of screen.getAllByRole("heading", { level: 2 })) {
      expect(heading).not.toHaveClass("ruby-text");
      expect(heading.querySelector(":scope > span.ruby-text")).not.toBeNull();
    }

    expect(container.querySelector(".text-primary")).not.toBeInTheDocument();
    expect(container.querySelector(".badge-warning")).not.toBeInTheDocument();
    expect(container.querySelector(".badge-soft")).not.toBeInTheDocument();
    expect(container.querySelector(".btn-primary")).not.toBeInTheDocument();
  });

  it("見出しと重複する受賞バッジを表示しない", () => {
    const { container } = render(<AwardPage />);

    expect(screen.queryByText("受賞")).not.toBeInTheDocument();
    expect(container.querySelector(".badge")).not.toBeInTheDocument();
  });
});
