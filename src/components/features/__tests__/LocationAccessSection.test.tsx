import { render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("@/lib/analytics/tracking", () => ({ track: jest.fn() }));

import { LocationAccessSection } from "../LocationAccessSection";
import type { LocationAccess } from "@/lib/location/location-access";

const baseAccess: LocationAccess = {
  stop: { id: "STP_000001_001", name: "区役所前", lat: 35.6941, lng: 139.7532 },
  facility: { lat: 35.694, lng: 139.753 },
  walkMeters: 320,
  hasSteps: false,
  hasSteepSlope: false,
  path: [
    [139.7532, 35.6941],
    [139.753, 35.694],
  ],
};

function renderSection(access: Partial<LocationAccess> = {}) {
  return render(
    <LocationAccessSection
      access={{ ...baseAccess, ...access }}
      facilityName="千代田区役所"
    />,
  );
}

function baseText(element: Element | null): string {
  if (element === null) return "";
  const clone = element.cloneNode(true) as Element;
  clone.querySelectorAll("rt").forEach((rt) => rt.remove());
  return clone.textContent ?? "";
}

function row(label: string): HTMLElement {
  const term = screen
    .getAllByRole("term")
    .find((element) => baseText(element) === label);
  if (term === undefined) {
    throw new Error(`expected ${label} as a term`);
  }
  const element = term.closest(".list-row");
  if (!(element instanceof HTMLElement)) {
    throw new Error(`expected ${label} inside a list row`);
  }
  return element;
}

function badgeLabels(root: HTMLElement): string[] {
  return [...root.querySelectorAll<HTMLElement>(".badge")].map((badge) =>
    baseText(badge),
  );
}

describe("LocationAccessSection", () => {
  it("バス停名と徒歩距離を同じ行に並べ、警告のない距離にはバッジを付けない", () => {
    renderSection();

    expect(baseText(row("バス停"))).toContain("区役所前");
    expect(baseText(row("徒歩距離"))).toContain("320m");
    expect(badgeLabels(row("徒歩距離"))).toEqual([]);
  });

  it("警告線を超える距離に結果ページと同じバッジを添える", () => {
    renderSection({ walkMeters: 640 });

    const distance = row("徒歩距離");
    expect(baseText(distance)).toContain("640m");
    expect(badgeLabels(distance)).toEqual(["バス停から遠い"]);
    const badge = distance.querySelector(".badge");
    expect(badge?.querySelector("ruby")).not.toBeNull();
    expect(badge).toHaveClass("badge", "badge-warning");
    expect(badge).not.toHaveClass("badge-outline");
  });

  it("階段と坂道を結果ページと同じバッジと説明文で示す", () => {
    renderSection({ hasSteps: true, hasSteepSlope: true });

    const detour = row("道のり");
    expect(badgeLabels(detour)).toEqual(["階段", "坂道"]);
    detour.querySelectorAll(".badge").forEach((badge) =>
      expect(badge).toHaveClass("badge-warning"),
    );
    expect(baseText(detour)).toContain("この道には1つ以上の階段があります。");
    expect(baseText(detour)).toContain("この道には勾配8%を超える坂があります。");
  });

  it("階段だけを検出したときも、道のりの行を出す", () => {
    renderSection({ hasSteps: true, hasSteepSlope: false });

    const detour = row("道のり");
    expect(badgeLabels(detour)).toEqual(["階段"]);
  });

  it("坂だけを検出したときも、道のりの行を出す", () => {
    renderSection({ hasSteps: false, hasSteepSlope: true });

    const detour = row("道のり");
    expect(badgeLabels(detour)).toEqual(["坂道"]);
  });

  it("階段も坂も検出しないときは、道のりの行を出さない", () => {
    renderSection();

    const labels = screen.getAllByRole("term").map((term) => baseText(term));
    expect(labels).not.toContain("道のり");
    expect(labels).toEqual(["バス停", "徒歩距離", "徒歩経路"]);
  });

  it("停留所から施設への徒歩経路をGoogleマップで開き、新しいタブを伝える", () => {
    renderSection();

    const link = within(row("徒歩経路")).getByRole("link", {
      name: /徒歩で移動\(Googleマップ\).*新しいタブで開きます/,
    });
    expect(link).toHaveAttribute(
      "href",
      "https://www.google.com/maps/dir/?api=1&origin=35.6941,139.7532&destination=35.694,139.753&travelmode=walking",
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveClass("min-h-[44px]");
    expect(link).toHaveClass("text-base");
  });

  it("欄の中に印刷するボタンを置き、塗りボタンの形と操作領域を保つ", () => {
    renderSection();

    const button = within(row("徒歩経路")).getByRole("button", {
      name: "印刷する",
    });
    expect(button.tagName).toBe("BUTTON");
    expect(button).toHaveClass("btn");
    expect(button).not.toHaveClass("btn-outline");
    expect(button).toHaveClass("rounded-full");
    expect(button).toHaveClass("min-h-[44px]");
    expect(button).toHaveClass("text-base");
  });

  it("見出しは基本情報と同じ大きさのh2にする", () => {
    renderSection();

    const heading = screen.getByRole("heading", {
      level: 2,
      name: "最寄りのバス停",
    });
    expect(heading).toHaveClass("text-xl");
    expect(heading.closest("section")).toHaveAttribute(
      "aria-labelledby",
      heading.id,
    );
  });
});
