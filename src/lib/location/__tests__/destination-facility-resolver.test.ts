import { resolveDestinationFacility } from "../destination-facility-resolver";
import { resolveLocationDetail } from "../location-detail-resolver";
import { loadLocationPageData } from "../location-page-data";

jest.mock("../location-page-data", () => ({ loadLocationPageData: jest.fn() }));
jest.mock("../location-detail-resolver", () => ({ resolveLocationDetail: jest.fn() }));

const FACILITY_ID = "urn:uuid:00000000-0000-4000-8000-000000000001";

const facilityLocation = {
  id: FACILITY_ID,
  name: "千代田区役所",
  lat: 35.694,
  lng: 139.753,
  area: "神田",
  imageUri: "https://example.test/city.jpg",
  imageCreator: "さくら",
  imageLicense: "https://creativecommons.org/licenses/by-sa/3.0/",
  image: {
    width: 1280,
    height: 853,
    variants: [
      { width: 480, path: "/generated/location-images/0123456789abcdef-480.webp" },
    ],
  },
  relatedPages: [{ name: "東京バリアフリーマップ", url: "https://example.test/bfm" }],
  osmElement: { type: "node" as const, id: 1 },
  wheelchair: "yes" as const,
  osmEditUrl: "https://www.openstreetmap.org/edit?node=1",
};

const data = { status: "success" as const, categories: [] };

describe("結果ページの施設解決", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(loadLocationPageData).mockReturnValue(data);
  });

  it("場所詳細と同じレコードから座標と表示情報を返す", () => {
    jest.mocked(resolveLocationDetail).mockReturnValue({
      status: "success",
      location: facilityLocation,
    });

    expect(resolveDestinationFacility(FACILITY_ID)).toEqual({
      status: "success",
      facility: {
        id: FACILITY_ID,
        name: "千代田区役所",
        lat: 35.694,
        lng: 139.753,
        imageUri: "https://example.test/city.jpg",
        imageCreator: "さくら",
        imageLicense: "https://creativecommons.org/licenses/by-sa/3.0/",
        image: facilityLocation.image,
        relatedPages: facilityLocation.relatedPages,
        osmElement: { type: "node", id: 1 },
        wheelchair: "yes",
      },
    });
    expect(loadLocationPageData).toHaveBeenCalledTimes(1);
    expect(resolveLocationDetail).toHaveBeenCalledWith(FACILITY_ID, data);
  });

  it.each([
    ["該当なし", { status: "not-found" as const }, "not-found"],
    [
      "データ欠落",
      { status: "data-load-error" as const, error: new Error("ENOENT") },
      "data-load-error",
    ],
    [
      "データ不正",
      {
        status: "error" as const,
        reason: "invalid-data" as const,
        error: new Error("不正"),
      },
      "invalid-data",
    ],
  ])("%sを区別して返す", (_label, resolved, expected) => {
    jest.mocked(resolveLocationDetail).mockReturnValue(resolved as never);

    expect(resolveDestinationFacility(FACILITY_ID)).toEqual({
      status: expected,
    });
  });

  it("写真のない施設でも表示情報を返す", () => {
    const { image, imageUri, imageCreator, imageLicense, ...withoutImage } =
      facilityLocation;
    void image;
    void imageUri;
    void imageCreator;
    void imageLicense;
    jest.mocked(resolveLocationDetail).mockReturnValue({
      status: "success",
      location: withoutImage,
    });

    const result = resolveDestinationFacility(FACILITY_ID);

    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.facility).not.toHaveProperty("image");
    expect(result.facility).not.toHaveProperty("imageUri");
  });
});
