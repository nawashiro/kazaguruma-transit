import { render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import DestinationFacilitySection from "../DestinationFacilitySection";

const BASE_FACILITY = {
  id: "urn:uuid:00000000-0000-4000-8000-000000000001",
  name: "千代田区役所",
  lat: 35.694,
  lng: 139.753,
  osmElement: { type: "node" as const, id: 1 },
};

const IMAGE = {
  width: 1280,
  height: 853,
  variants: [
    { width: 480, path: "/generated/location-images/0123456789abcdef-480.webp" },
    { width: 960, path: "/generated/location-images/fedcba9876543210-960.webp" },
    { width: 1280, path: "/generated/location-images/89abcdef01234567-1280.webp" },
  ],
};

function renderFacility(overrides: Partial<Parameters<typeof DestinationFacilitySection>[0]["facility"]> = {}) {
  return render(
    <DestinationFacilitySection
      facility={{
        ...BASE_FACILITY,
        relatedPages: [],
        wheelchair: null,
        ...overrides,
      }}
    />,
  );
}

describe("結果ページの目的地施設情報", () => {
  it("施設名を見出しにし、車いす情報はその下の階層に置く", () => {
    renderFacility({ wheelchair: "yes" });

    const facilityHeading = screen.getByRole("heading", {
      level: 2,
      name: "千代田区役所",
    });
    const wheelchairHeading = screen.getByRole("heading", {
      level: 3,
      name: "車いす情報",
    });
    expect(facilityHeading).toHaveClass("text-xl");
    expect(wheelchairHeading).toHaveClass("text-lg");
    expect(
      facilityHeading.compareDocumentPosition(wheelchairHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("施設名にはルビを付けず、車いす情報の見出しには付ける", () => {
    renderFacility({ wheelchair: "yes" });

    expect(
      screen.getByRole("heading", { level: 2, name: "千代田区役所" }),
    ).not.toHaveClass("ruby-text");
    expect(
      screen.getByRole("heading", { level: 3, name: "車いす情報" }),
    ).toHaveClass("ruby-text");
  });

  it("写真があれば施設名の直下に派生画像と撮影者・ライセンスを表示する", () => {
    const { container } = renderFacility({
      image: IMAGE,
      imageUri: "https://example.test/city.jpg",
      imageCreator: "さくら",
      imageLicense: "https://creativecommons.org/licenses/by-sa/3.0/",
    });

    const heading = screen.getByRole("heading", { level: 2, name: "千代田区役所" });
    const figure = container.querySelector("figure");
    if (!(figure instanceof HTMLElement)) {
      throw new Error("expected the photo figure");
    }
    expect(
      heading.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    const image = figure.querySelector("img");
    expect(image).toHaveAttribute("src", IMAGE.variants[2].path);
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image).toHaveAttribute(
      "srcset",
      expect.stringContaining(IMAGE.variants[0].path),
    );
    expect(figure).toHaveClass("max-w-xs");
    expect(image).toHaveAttribute("sizes", "320px");
    expect(figure.querySelector("figcaption")).toHaveTextContent(
      "さくら・CC BY-SA 3.0",
    );
    expect(
      screen.getByRole("link", { name: /CC BY-SA 3\.0.*新しいタブで開きます/ }),
    ).toHaveAttribute(
      "href",
      "https://creativecommons.org/licenses/by-sa/3.0/",
    );
  });

  it("派生画像がなければ写真欄を出さない", () => {
    const { container } = renderFacility({
      imageUri: "https://example.test/city.jpg",
      imageCreator: "さくら",
      imageLicense: "https://creativecommons.org/licenses/by-sa/3.0/",
    });

    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("figcaption")).toBeNull();
  });

  it("車いす対応が未登録なら情報なしと追加する導線を出す", () => {
    renderFacility({ wheelchair: null });

    const wheelchairSection = screen
      .getByRole("heading", { level: 3, name: "車いす情報" })
      .closest("section");
    if (!(wheelchairSection instanceof HTMLElement)) {
      throw new Error("expected the wheelchair section");
    }
    expect(wheelchairSection).toHaveTextContent("情報なし");
    expect(wheelchairSection).toHaveTextContent("追加してください。");
    expect(
      within(wheelchairSection).getByRole("link", {
        name: /追加する（WheelMapを開きます）.*新しいタブで開きます/,
      }),
    ).toHaveAttribute("href", "https://wheelmap.org/nodes/1");
  });

  it("関連リンクは別の見出しで表示し、なければ見出しを出さない", () => {
    const relatedPages = [
      { name: "東京バリアフリーマップ", url: "https://example.test/bfm" },
    ];
    const { rerender } = renderFacility({ relatedPages });

    const barrierSection = screen
      .getByRole("heading", { level: 3, name: "バリアフリー情報" })
      .closest("section");
    expect(barrierSection).not.toBeNull();
    expect(
      within(barrierSection as HTMLElement).getByRole("link", {
        name: /東京バリアフリーマップ/,
      }),
    ).toHaveAttribute("href", "https://example.test/bfm");

    rerender(
      <DestinationFacilitySection
        facility={{ ...BASE_FACILITY, relatedPages: [], wheelchair: null }}
      />,
    );
    expect(
      screen.queryByRole("heading", { name: "バリアフリー情報" }),
    ).not.toBeInTheDocument();
  });

  it("編集リンクの直後にOpenStreetMapの出典を置く", () => {
    renderFacility({ wheelchair: "yes" });

    const link = screen.getByRole("link", {
      name: /編集する（WheelMapを開きます）/,
    });
    const source = screen
      .getByRole("link", { name: /OpenStreetMap contributors/ })
      .closest("p");
    if (!(source instanceof HTMLElement)) {
      throw new Error("expected the source line");
    }
    expect(
      link.compareDocumentPosition(source) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});
