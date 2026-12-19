import type { LocationCategoryWithArea } from "@/lib/location/location-page-data";

export {};

const mockLoadLocationPageData = jest.fn();

jest.mock("next/navigation", () => ({
  notFound: jest.fn(),
}));

jest.mock("@/lib/location/location-page-data", () => {
  const actual = jest.requireActual("@/lib/location/location-page-data");
  return {
    ...actual,
    loadLocationPageData: () => mockLoadLocationPageData(),
  };
});

const park = {
  id: "urn:uuid:00000000-0000-4000-8000-000000000001",
  name: "日比谷公園",
  lat: 35.681,
  lng: 139.761,
  area: "日比谷",
  relatedPages: [],
  osmElement: { type: "node", id: 1 },
  wheelchair: null,
  osmEditUrl: "https://example.test/edit/1",
};

const library = {
  id: "urn:uuid:00000000-0000-4000-8000-000000000002",
  name: "千代田図書館",
  lat: 35.695,
  lng: 139.765,
  area: "富士見",
  relatedPages: [],
  osmElement: { type: "node", id: 2 },
  wheelchair: null,
  osmEditUrl: "https://example.test/edit/2",
};

const categories = [
  { category: "公園", categoryId: "1302", locations: [park] },
  { category: "図書館", categoryId: "1512", locations: [library] },
] as unknown as LocationCategoryWithArea[];

async function generateMetadata(categoryId: string) {
  const pageModule = await import("@/app/locations/[category-id]/page");
  return pageModule.generateMetadata({
    params: Promise.resolve({ "category-id": categoryId }),
    searchParams: Promise.resolve({}),
  });
}

describe("場所カテゴリのmetadata", () => {
  beforeEach(() => {
    mockLoadLocationPageData.mockReset();
    mockLoadLocationPageData.mockResolvedValue({
      status: "success",
      categories,
    });
  });

  it("カテゴリ名をtitleに入れる", async () => {
    const metadata = await generateMetadata("1302");

    expect(metadata.title).toContain("公園");
    expect(metadata.description).toContain("公園");
  });

  it("カテゴリごとに違うtitleを返す", async () => {
    const park = await generateMetadata("1302");
    const library = await generateMetadata("1512");

    expect(park.title).not.toBe(library.title);
  });

  it("canonicalとog:urlを自分自身にする", async () => {
    const metadata = await generateMetadata("1302");

    expect(metadata.alternates?.canonical).toBe("/locations/1302");
    expect(metadata.openGraph?.url).toBe("/locations/1302");
  });

  it("存在しないカテゴリは検索結果に出さない", async () => {
    const metadata = await generateMetadata("9999");

    expect(metadata.robots).toEqual({ index: false });
  });
});
