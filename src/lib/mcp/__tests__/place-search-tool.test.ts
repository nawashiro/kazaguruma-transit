jest.mock("server-only", () => ({}), { virtual: true });

import { runReverseGeocode, runSearchPlaces } from "../tools/place-search";
import { getGeocodeSearcher } from "@/lib/location/geocode-searcher";
import { createWalkMeasurer } from "@/lib/location/walk-measurer";
import { findFacilityByOsmElement } from "@/lib/location/facility-osm-lookup";

jest.mock("@/lib/config/app-config", () => ({
  appConfig: { appUrl: "https://kazaguruma-transit.nawashiro.dev" },
}));

jest.mock("@/lib/location/geocode-searcher", () => ({
  getGeocodeSearcher: jest.fn(),
}));

jest.mock("@/lib/location/walk-measurer", () => ({
  createWalkMeasurer: jest.fn(),
}));

jest.mock("@/lib/location/facility-osm-lookup", () => ({
  findFacilityByOsmElement: jest.fn(),
}));

const FACILITY_ID = "urn:uuid:00000000-0000-4000-8000-000000000001";

const search = jest.fn();
const reverse = jest.fn();

describe("search_places ツール", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(getGeocodeSearcher).mockReturnValue({ search, reverse } as never);
    jest.mocked(createWalkMeasurer).mockResolvedValue(() => 320);
    jest.mocked(findFacilityByOsmElement).mockReturnValue(null);
  });

  it("名前から候補を探し、住所・座標・種別・車いす・徒歩距離・OSM要素を返す", async () => {
    search.mockReturnValue([
      {
        name: "千代田区役所",
        address: "千代田区九段南1丁目2番",
        lat: 35.69,
        lng: 139.75,
        kind: "public",
        osmElement: { type: "node", id: 99 },
        wheelchair: "yes",
      },
    ]);

    const output = await runSearchPlaces({ q: "千代田区役所" });

    expect(search).toHaveBeenCalledWith("千代田区役所");
    expect(output.results).toEqual([
      {
        name: "千代田区役所",
        address: "千代田区九段南1丁目2番",
        lat: 35.69,
        lng: 139.75,
        kind: "public",
        walkMeters: 320,
        osmElement: { type: "node", id: 99 },
        wheelchair: "yes",
      },
    ]);
  });

  it("場所カタログに一致する候補には場所詳細のURLを付ける", async () => {
    const osmElement = { type: "node" as const, id: 99 };
    search.mockReturnValue([
      {
        name: "千代田区役所",
        address: "千代田区九段南1丁目2番",
        lat: 35.69,
        lng: 139.75,
        kind: "public",
        osmElement,
      },
    ]);
    jest.mocked(findFacilityByOsmElement).mockReturnValue({
      id: FACILITY_ID,
      name: "千代田区役所",
      lat: 35.69,
      lng: 139.75,
      relatedPages: [],
      osmElement,
      wheelchair: "yes",
    });

    const output = await runSearchPlaces({ q: "千代田区役所" });

    expect(output.results[0].url).toBe(
      `https://kazaguruma-transit.nawashiro.dev/locations/location-detail/${encodeURIComponent(FACILITY_ID)}`,
    );
  });

  it("徒歩距離を測れないときは距離を付けずに成功する", async () => {
    jest.mocked(createWalkMeasurer).mockResolvedValue(null);
    search.mockReturnValue([
      { name: "神田駅", address: "千代田区神田1番", lat: 35.69, lng: 139.77, kind: "station" },
    ]);

    const output = await runSearchPlaces({ q: "神田駅" });

    expect(output.results[0]).toEqual({
      name: "神田駅",
      address: "千代田区神田1番",
      lat: 35.69,
      lng: 139.77,
      kind: "station",
    });
    expect(output.results[0].walkMeters).toBeUndefined();
  });

  it("候補がなければ空の結果を返す", async () => {
    search.mockReturnValue([]);

    expect(await runSearchPlaces({ q: "あああ" })).toEqual({ results: [] });
  });

  it("空の検索語はエラーにする", async () => {
    await expect(runSearchPlaces({ q: "   " })).rejects.toThrow(/検索語/u);
    expect(search).not.toHaveBeenCalled();
  });

  it("地点索引を読み込めなければエラーにする", async () => {
    jest.mocked(getGeocodeSearcher).mockReturnValue(null);

    await expect(runSearchPlaces({ q: "神田" })).rejects.toThrow(/索引/u);
  });
});

describe("reverse_geocode ツール", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(getGeocodeSearcher).mockReturnValue({ search, reverse } as never);
    jest.mocked(createWalkMeasurer).mockResolvedValue(() => 120);
  });

  it("座標から住所と最寄り停留所までの徒歩距離を返す", async () => {
    reverse.mockReturnValue("千代田区九段南1丁目2番");

    const output = await runReverseGeocode({ lat: 35.69, lng: 139.75 });

    expect(output).toEqual({
      location: {
        lat: 35.69,
        lng: 139.75,
        address: "千代田区九段南1丁目2番",
        walkMeters: 120,
      },
    });
  });

  it("千代田区の外の座標は見つからないことを示すエラーにする", async () => {
    reverse.mockReturnValue(null);

    await expect(runReverseGeocode({ lat: 35.5, lng: 139.5 })).rejects.toThrow(
      /見つかりません/u,
    );
  });

  it("範囲外の座標はエラーにする", async () => {
    await expect(runReverseGeocode({ lat: 95, lng: 139.5 })).rejects.toThrow(
      /座標/u,
    );
    expect(reverse).not.toHaveBeenCalled();
  });
});
