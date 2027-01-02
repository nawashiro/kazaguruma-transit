import { buildSitemapEntries } from "@/lib/site/sitemap-entries";

const categories = [
  {
    categoryId: "0702",
    locations: [
      { id: "urn:uuid:00000000-0000-4000-8000-000000000001" },
      { id: "urn:uuid:00000000-0000-4000-8000-000000000002" },
    ],
  },
  {
    categoryId: "0801",
    locations: [{ id: "urn:uuid:00000000-0000-4000-8000-000000000003" }],
  },
];

describe("サイトマップ", () => {
  it("公開ページと場所のURLを収録する", () => {
    const urls = buildSitemapEntries("https://example.test", categories).map(
      (entry) => entry.url,
    );

    expect(urls).toEqual([
      "https://example.test",
      "https://example.test/beginners-guide",
      "https://example.test/usage",
      "https://example.test/site-guide",
      "https://example.test/award",
      "https://example.test/license",
      "https://example.test/locations/0702",
      "https://example.test/locations/0801",
      "https://example.test/locations/location-detail/urn%3Auuid%3A00000000-0000-4000-8000-000000000001",
      "https://example.test/locations/location-detail/urn%3Auuid%3A00000000-0000-4000-8000-000000000002",
      "https://example.test/locations/location-detail/urn%3Auuid%3A00000000-0000-4000-8000-000000000003",
    ]);
  });

  it("リダイレクトする場所一覧を収録しない", () => {
    const urls = buildSitemapEntries("https://example.test", categories).map(
      (entry) => entry.url,
    );

    expect(urls).not.toContain("https://example.test/locations");
  });

  it.each(["/login", "/signup", "/settings", "/rate-limit", "/routes", "/discussions"])(
    "%s を収録しない",
    (path) => {
      const urls = buildSitemapEntries("https://example.test", categories).map(
        (entry) => entry.url,
      );

      expect(urls).not.toContain(`https://example.test${path}`);
    },
  );

  it("すべてのURLをhttpsの絶対URLにする", () => {
    const urls = buildSitemapEntries("https://example.test", categories).map(
      (entry) => entry.url,
    );

    expect(urls.every((url) => url.startsWith("https://"))).toBe(true);
  });

  it("appUrlの末尾スラッシュを重ねない", () => {
    const urls = buildSitemapEntries("https://example.test/", categories).map(
      (entry) => entry.url,
    );

    expect(urls[0]).toBe("https://example.test");
    expect(urls).not.toContain("https://example.test//usage");
  });

  it("lastModifiedを出力しない", () => {
    const entries = buildSitemapEntries("https://example.test", categories);

    expect(entries.every((entry) => entry.lastModified === undefined)).toBe(true);
  });

  it("同じ場所を複数のカテゴリが持ってもURLを重ねない", () => {
    const urls = buildSitemapEntries("https://example.test", [
      { categoryId: "0702", locations: [{ id: "urn:uuid:same" }] },
      { categoryId: "0801", locations: [{ id: "urn:uuid:same" }] },
    ]).map((entry) => entry.url);

    expect(urls).toEqual([
      "https://example.test",
      "https://example.test/beginners-guide",
      "https://example.test/usage",
      "https://example.test/site-guide",
      "https://example.test/award",
      "https://example.test/license",
      "https://example.test/locations/0702",
      "https://example.test/locations/0801",
      "https://example.test/locations/location-detail/urn%3Auuid%3Asame",
    ]);
  });

  it("appUrlが空なら空のサイトマップを返す", () => {
    expect(buildSitemapEntries("", categories)).toEqual([]);
  });
});
