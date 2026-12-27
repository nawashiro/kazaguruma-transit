import {
  buildDiscussionListUrl,
  buildDiscussionUrl,
  buildLicenseUrl,
  buildPlaceCategoryUrl,
  buildPlaceDetailUrl,
  buildRoutePageUrl,
} from "../web-url";

const APP_URL = "https://kazaguruma-transit.nawashiro.dev";
const TRAILING_SLASH_APP_URL = "https://kazaguruma-transit.nawashiro.dev/";

const QUERY = {
  origin: { lat: 35.68, lng: 139.76 },
  destination: { lat: 35.69, lng: 139.75 },
  time: "2026-07-18T09:30",
  isDeparture: true,
  prioritizeSpeed: false,
};

describe("web-url", () => {
  it("経路の結果ページの絶対URLを組み立てる", () => {
    const url = new URL(buildRoutePageUrl(APP_URL, QUERY));

    expect(url.origin).toBe("https://kazaguruma-transit.nawashiro.dev");
    expect(url.pathname).toBe("/routes");
    expect(url.searchParams.get("origin")).toBe("35.68,139.76");
    expect(url.searchParams.get("destination")).toBe("35.69,139.75");
    expect(url.searchParams.get("time")).toBe("2026-07-18T09:30");
    expect(url.searchParams.get("isDeparture")).toBe("true");
    expect(url.searchParams.get("prioritizeSpeed")).toBe("false");
  });

  it("末尾にスラッシュがあっても二重にしない", () => {
    expect(buildPlaceDetailUrl(TRAILING_SLASH_APP_URL, "urn:uuid:1")).toBe(
      `${APP_URL}/locations/location-detail/urn%3Auuid%3A1`,
    );
  });

  it("場所詳細のURLは識別子をエンコードする", () => {
    expect(
      buildPlaceDetailUrl(
        APP_URL,
        "urn:uuid:00000000-0000-4000-8000-000000000001",
      ),
    ).toBe(
      `${APP_URL}/locations/location-detail/urn%3Auuid%3A00000000-0000-4000-8000-000000000001`,
    );
  });

  it("場所カテゴリのURLを組み立てる", () => {
    expect(buildPlaceCategoryUrl(APP_URL, "1302")).toBe(
      `${APP_URL}/locations/1302`,
    );
  });

  it("意見交換のURLはnaddrを使う", () => {
    const url = buildDiscussionUrl(APP_URL, {
      dTag: "bus-stops",
      authorPubkey: "a".repeat(64),
    });

    expect(url.startsWith(`${APP_URL}/discussions/naddr1`)).toBe(true);
  });

  it("意見交換一覧とライセンスのURLを組み立てる", () => {
    expect(buildDiscussionListUrl(APP_URL)).toBe(`${APP_URL}/discussions`);
    expect(buildLicenseUrl(APP_URL)).toBe(`${APP_URL}/license`);
  });

  it("appUrlが空ならエラーにする", () => {
    expect(() => buildLicenseUrl("")).toThrow();
    expect(() => buildPlaceCategoryUrl("   ", "1302")).toThrow();
  });
});
