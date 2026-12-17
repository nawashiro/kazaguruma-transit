import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import AwardPage from "../page";

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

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
    const { container } = render(<AwardPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "受賞について" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "行政課題解決賞" }),
    ).toBeInTheDocument();
    expect(Array.from(container.querySelectorAll("dd"), baseText)).toEqual([
      "サービス開発部門 ファイナリスト",
      "2025年10月25日",
      "東京都デジタルサービス局（都知事杯オープンデータ・ハッカソン運営事務局）",
    ]);

    const projectLink = screen.getByRole("link", { name: /東京都の作品紹介を見る/ });
    expect(projectLink).not.toHaveClass("ruby-text");
    expect(projectLink).toHaveClass("btn-outline");
    expect(projectLink).not.toHaveClass("btn-neutral");
    expect(projectLink.querySelector("span ruby")).not.toBeNull();
    expect(projectLink).toHaveAttribute(
      "href",
      "https://odhackathon.metro.tokyo.lg.jp/collection/54/?year=2025",
    );

    const badgeLink = screen.getByRole("link", { name: "オープンバッジを確認する" });
    expect(badgeLink).not.toHaveClass("ruby-text");
    expect(badgeLink.querySelector("span ruby")).not.toBeNull();
    expect(badgeLink).toHaveAttribute(
      "href",
      "https://www.openbadge-global.com/ns/portal/openbadge/public/assertions/detail/RWRseGxrR0NmM0Q5QnAwdTdjeHFHdz09",
    );
  });

  it("説明文の辞書の語にルビを組む", () => {
    const { container } = render(<AwardPage />);

    const description = container.querySelector("p.whitespace-pre-line");
    expect(description).not.toBeNull();

    const rubies = Array.from(description?.querySelectorAll("ruby") ?? []);
    const bases = rubies.map((ruby) => baseText(ruby));

    expect(bases).toContain("乗換案内");
    expect(bases).toContain("取組");
    expect(bases).toContain("行政課題解決賞");
    expect(bases).toContain("受賞");
    expect(bases.filter((base) => base === "風")).toHaveLength(1);
  });

  it("説明の風ぐるまを、風だけの既存ルビで表示する", () => {
    const { container } = render(<AwardPage />);

    const windRubies = Array.from(container.querySelectorAll("ruby")).filter(
      (ruby) => baseText(ruby) === "風",
    );

    expect(windRubies).toHaveLength(1);
    const [ruby] = windRubies;
    expect(ruby.querySelector("rt")).toHaveTextContent("かざ");
    expect(ruby.textContent).toBe("風かざ");
  });

  it("見出しを直接ルビ対象にし、低コントラストなテーマ色を使わない", () => {
    const { container } = render(<AwardPage />);

    for (const heading of screen.getAllByRole("heading", { level: 2 })) {
      expect(heading).not.toHaveClass("ruby-text");
      const label = heading.querySelector(":scope > span");
      expect(label).not.toBeNull();
      expect(label?.querySelector("ruby")).not.toBeNull();
    }

    expect(container.querySelector(".text-primary")).not.toBeInTheDocument();
    expect(container.querySelector(".badge-warning")).not.toBeInTheDocument();
    expect(container.querySelector(".badge-soft")).not.toBeInTheDocument();
    expect(container.querySelector(".btn-primary")).not.toBeInTheDocument();
  });

  it("見出しと重複する受賞バッジを表示しない", () => {
    const { container } = render(<AwardPage />);

    for (const element of screen.queryAllByText("受賞")) {
      expect(element.closest("h1, h2, ruby")).not.toBeNull();
    }
    expect(container.querySelector(".badge")).not.toBeInTheDocument();
  });
});
