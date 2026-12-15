import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, jest } from "@jest/globals";
import LicensePage from "@/app/license/page";

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

jest.mock("@/lib/license/licensePayload", () => ({
  getLicensePagePayload: jest.fn(async () => ({
    software: { name: "app", version: "1.0.0", license: "MIT", author: "Team" },
    openData: [{ id: "1", name: "地域福祉交通「風ぐるま」", licenseName: "CC BY" }],
    dependencies: [{ packageName: "react", version: "19.1.0", license: "MIT" }],
    generatedAt: "2026-02-16T00:00:00.000Z",
  })),
}));

describe("LicensePage sections", () => {
  it("open data 名の風ぐるまを、風だけの既存ルビで表示する", async () => {
    const ui = await LicensePage();
    render(ui);

    const openDataTable = screen.getByRole("table", {
      name: "使用オープンデータ",
    });
    const ruby = Array.from(openDataTable.querySelectorAll("ruby")).find(
      (candidate) => baseText(candidate) === "風",
    );
    expect(ruby?.querySelector("rt")?.textContent).toBe("かざ");
    expect(ruby?.textContent).toBe("風かざ");
  });

  it("表の見出しとオープンデータ名にルビを組む", async () => {
    const ui = await LicensePage();
    render(ui);

    const softwareTable = screen.getByRole("table", {
      name: "本ソフトウェア",
    });
    for (const name of ["名前", "権利者", "ご支援はこちらから"]) {
      const header = within(softwareTable).getByRole("rowheader", { name });
      expect(header.querySelector("ruby")).not.toBeNull();
    }

    const openDataTable = screen.getByRole("table", {
      name: "使用オープンデータ",
    });
    const bases = Array.from(openDataTable.querySelectorAll("ruby")).map(
      (ruby) => baseText(ruby),
    );
    expect(bases).toContain("位置参照情報");
    expect(bases).toContain("公共");
  });

  it("shows three section headings", async () => {
    const ui = await LicensePage();
    render(ui);

    expect(
      screen.getByRole("heading", { name: "本ソフトウェア", level: 2 })
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "使用オープンデータ", level: 2 })
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "導入パッケージ", level: 2 })
    ).toBeTruthy();
  });
});
