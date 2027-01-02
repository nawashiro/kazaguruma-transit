jest.mock("server-only", () => ({}), { virtual: true });

import {
  runGetPlace,
  runListPlaceCategories,
  runListPlaces,
} from "../tools/place-catalog";
import { loadLocationPageData } from "@/lib/location/location-page-data";
import { loadLocationAccess } from "@/lib/location/location-access";
import { resolveNearbyToilets } from "@/lib/location/nearby-toilets";

jest.mock("@/lib/config/app-config", () => ({
  appConfig: { appUrl: "https://kazaguruma-transit.nawashiro.dev" },
}));

jest.mock("@/lib/location/location-page-data", () => ({
  loadLocationPageData: jest.fn(),
}));

jest.mock("@/lib/location/location-access", () => ({
  loadLocationAccess: jest.fn(),
}));

jest.mock("@/lib/location/nearby-toilets", () => ({
  resolveNearbyToilets: jest.fn(),
}));

const ID_A = "urn:uuid:00000000-0000-4000-8000-000000000001";
const ID_B = "urn:uuid:00000000-0000-4000-8000-000000000002";

const LOCATION_A = {
  id: ID_A,
  name: "千代田区役所",
  lat: 35.69,
  lng: 139.75,
  area: "九段南",
  relatedPages: [{ name: "バリアフリーマップ", url: "https://example.com/map" }],
  osmElement: { type: "node" as const, id: 99 },
  wheelchair: "yes" as const,
  phone: { display: "03-0000-0000", tel: "tel:03-0000-0000" },
  websiteUri: "https://example.com/",
  wikipediaUri: undefined,
  osmEditUrl: "https://www.openstreetmap.org/edit?node=99",
  openingHours: "Mo-Fr 08:30-17:15",
  image: {
    width: 640,
    height: 480,
    variants: [{ width: 640, path: "/generated/location-images/0123456789abcdef-640.webp" }],
  },
  imageCreator: "作者",
  imageLicense: "CC-BY-4.0",
};

const LOCATION_B = {
  id: ID_B,
  name: "神田神社",
  lat: 35.702,
  lng: 139.768,
  area: "外神田",
  relatedPages: [],
  osmElement: { type: "way" as const, id: 100 },
  wheelchair: "limited" as const,
  osmEditUrl: "https://www.openstreetmap.org/edit?way=100",
};

const PAGE_DATA = {
  status: "success" as const,
  categories: [
    { category: "行政", categoryId: "1302", locations: [LOCATION_A] },
    { category: "神社", categoryId: "0101", locations: [LOCATION_B] },
  ],
};

const ACCESS = {
  stop: { id: "STP_1", name: "区役所前", lat: 35.6901, lng: 139.7501 },
  facility: { lat: 35.69, lng: 139.75 },
  walkMeters: 320,
  hasSteps: true,
  hasSteepSlope: false,
  path: [[139.7501, 35.6901], [139.75, 35.69]] as Array<[number, number]>,
};

const TOILETS = [
  {
    element: { type: "node" as const, id: 5 },
    lat: 35.691,
    lng: 139.751,
    name: "公衆トイレA",
    distanceMeters: 80,
    wheelchair: "yes" as const,
    accessCustomers: false,
    fee: false,
    hasSteps: false,
    hasSteepSlope: false,
  },
];

describe("場所カタログのツール", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(loadLocationPageData).mockReturnValue(PAGE_DATA as never);
    jest.mocked(loadLocationAccess).mockResolvedValue(ACCESS);
    jest.mocked(resolveNearbyToilets).mockResolvedValue(TOILETS);
  });

  it("カテゴリ一覧を場所の件数とカテゴリURL付きで返す", async () => {
    const output = await runListPlaceCategories();

    expect(output.categories).toEqual([
      {
        categoryId: "1302",
        name: "行政",
        count: 1,
        url: "https://kazaguruma-transit.nawashiro.dev/locations/1302",
      },
      {
        categoryId: "0101",
        name: "神社",
        count: 1,
        url: "https://kazaguruma-transit.nawashiro.dev/locations/0101",
      },
    ]);
  });

  it("カテゴリの場所一覧を返し、場所詳細のURLを付ける", async () => {
    const output = await runListPlaces({ categoryId: "1302" });

    expect(output.category).toEqual({ categoryId: "1302", name: "行政" });
    expect(output.url).toBe("https://kazaguruma-transit.nawashiro.dev/locations/1302");
    expect(output.places).toEqual([
      expect.objectContaining({
        id: ID_A,
        name: "千代田区役所",
        lat: 35.69,
        lng: 139.75,
        area: "九段南",
        wheelchair: "yes",
        url: `https://kazaguruma-transit.nawashiro.dev/locations/location-detail/${encodeURIComponent(ID_A)}`,
      }),
    ]);
  });

  it("座標を指定するとカテゴリ内を距離の近い順に返す", async () => {
    jest.mocked(loadLocationPageData).mockReturnValue({
      status: "success",
      categories: [
        {
          category: "神社",
          categoryId: "0101",
          locations: [
            { ...LOCATION_B, name: "遠い神社", lat: 35.8, lng: 139.8 },
            { ...LOCATION_B, id: ID_A, name: "近い神社", lat: 35.701, lng: 139.769 },
          ],
        },
      ],
    } as never);

    const output = await runListPlaces({
      categoryId: "0101",
      near: { lat: 35.7, lng: 139.77 },
    });

    expect(output.places.map((place) => place.name)).toEqual([
      "近い神社",
      "遠い神社",
    ]);
    expect(output.places[0].distanceKm ?? Number.POSITIVE_INFINITY).toBeLessThan(
      output.places[1].distanceKm ?? Number.POSITIVE_INFINITY,
    );
  });

  it("存在しないカテゴリはエラーにする", async () => {
    await expect(runListPlaces({ categoryId: "9999" })).rejects.toThrow(
      /カテゴリ/u,
    );
  });

  it("場所の詳細を、車いす・営業時間・アクセス・トイレ・関連ページ・画像・編集リンク付きで返す", async () => {
    const output = await runGetPlace({ id: ID_A });

    expect(output.id).toBe(ID_A);
    expect(output.name).toBe("千代田区役所");
    expect(output.url).toBe(
      `https://kazaguruma-transit.nawashiro.dev/locations/location-detail/${encodeURIComponent(ID_A)}`,
    );
    expect(output.categories).toEqual([{ categoryId: "1302", name: "行政" }]);
    expect(output.wheelchair).toEqual(
      expect.objectContaining({
        tag: "yes",
        state: "全面",
        description: "入口には段がなく、全部の部屋に段がありません。",
        referenceUrl: "https://wheelmap.org/nodes/99",
      }),
    );
    expect(output.openingHours).toEqual(
      expect.objectContaining({
        raw: "Mo-Fr 08:30-17:15",
        state: expect.stringMatching(/open|closed/),
        notice: expect.any(String),
      }),
    );
    expect(output.access).toEqual({
      stop: { id: "STP_1", name: "区役所前", lat: 35.6901, lng: 139.7501 },
      walkMeters: 320,
      hasSteps: true,
      hasSteepSlope: false,
    });
    expect(output.nearbyToilets).toEqual(TOILETS);
    expect(resolveNearbyToilets).toHaveBeenCalledWith({
      lat: LOCATION_A.lat,
      lng: LOCATION_A.lng,
    });
    expect(output.relatedPages).toEqual(LOCATION_A.relatedPages);
    expect(output.image).toEqual(
      expect.objectContaining({
        width: 640,
        height: 480,
        creator: "作者",
        license: "CC-BY-4.0",
        src: "/generated/location-images/0123456789abcdef-640.webp",
      }),
    );
    expect(output.osmEditUrl).toBe(LOCATION_A.osmEditUrl);
    expect(output.phone).toEqual(LOCATION_A.phone);
    expect(output.websiteUri).toBe(LOCATION_A.websiteUri);
    expect(output.osmElement).toEqual(LOCATION_A.osmElement);
  });

  it("最寄り停留所がない場所はaccessを省いて詳細を返す", async () => {
    jest.mocked(loadLocationAccess).mockResolvedValue(null);

    const output = await runGetPlace({ id: ID_B });

    expect(output.access).toBeUndefined();
    expect(output.name).toBe("神田神社");
  });

  it("存在しない場所IDは見つからないことを示すエラーにする", async () => {
    await expect(
      runGetPlace({ id: "urn:uuid:00000000-0000-4000-8000-000000000099" }),
    ).rejects.toThrow(/見つかりません/u);
  });

  it("場所IDの形式が不正ならエラーにする", async () => {
    await expect(runGetPlace({ id: "not-a-facility" })).rejects.toThrow(
      /見つかりません/u,
    );
  });

  it("場所データを読み込めないときはエラーにする", async () => {
    jest.mocked(loadLocationPageData).mockReturnValue({
      status: "error",
      error: new Error("ENOENT"),
    } as never);

    await expect(runListPlaceCategories()).rejects.toThrow(/場所データ/u);
  });
});
