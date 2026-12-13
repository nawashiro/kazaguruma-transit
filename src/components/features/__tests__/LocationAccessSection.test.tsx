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

function row(label: string): HTMLElement {
  const term = screen.getByText(label, { selector: "dt" });
  const element = term.closest(".list-row");
  if (!(element instanceof HTMLElement)) {
    throw new Error(`expected ${label} inside a list row`);
  }
  return element;
}

describe("LocationAccessSection", () => {
  it("バス停名と徒歩距離を同じ行に並べ、警告のない距離にはバッジを付けない", () => {
    renderSection();

    expect(row("バス停")).toHaveTextContent("区役所前");
    expect(row("徒歩距離")).toHaveTextContent("320m");
    expect(within(row("徒歩距離")).queryByText("バス停から遠い")).toBeNull();
  });

  it("警告線を超える距離に結果ページと同じバッジを添える", () => {
    renderSection({ walkMeters: 640 });

    const distance = row("徒歩距離");
    expect(distance).toHaveTextContent("640m");
    const label = within(distance).getByText("バス停から遠い");
    expect(label).toHaveClass("ruby-text");
    expect(label.closest(".badge")).toHaveClass("badge", "badge-warning");
    expect(label.closest(".badge")).not.toHaveClass("badge-outline");
  });

  it("階段と坂道を結果ページと同じバッジと説明文で示す", () => {
    renderSection({ hasSteps: true, hasSteepSlope: true });

    const detour = row("道のり");
    expect(within(detour).getByText("階段").closest(".badge")).toHaveClass("badge-warning");
    expect(detour).toHaveTextContent("この道には1つ以上の階段があります。");
    expect(within(detour).getByText("坂道").closest(".badge")).toHaveClass("badge-warning");
    expect(detour).toHaveTextContent("この道には勾配8%を超える坂があります。");
  });

  it("階段だけを検出したときも、道のりの行を出す", () => {
    renderSection({ hasSteps: true, hasSteepSlope: false });

    const detour = row("道のり");
    expect(within(detour).getByText("階段")).toBeInTheDocument();
    expect(within(detour).queryByText("坂道")).toBeNull();
  });

  it("坂だけを検出したときも、道のりの行を出す", () => {
    renderSection({ hasSteps: false, hasSteepSlope: true });

    const detour = row("道のり");
    expect(within(detour).getByText("坂道")).toBeInTheDocument();
    expect(within(detour).queryByText("階段")).toBeNull();
  });

  it("階段も坂も検出しないときは、道のりの行を出さない", () => {
    renderSection();

    expect(screen.queryByText("道のり", { selector: "dt" })).toBeNull();
    expect(
      screen.queryByText("階段も勾配8%を超える坂もありません。"),
    ).toBeNull();
    const labels = screen
      .getAllByRole("term")
      .map((term) => term.textContent);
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
