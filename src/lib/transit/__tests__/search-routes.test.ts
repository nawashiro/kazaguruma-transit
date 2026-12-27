import { searchRoutes, searchRoutesCore } from "../search-routes";
import { checkRateLimit } from "@/lib/api/rate-limit";
import { TransitService } from "../transit-service";
import { loadLocationPageData } from "@/lib/location/location-page-data";
import { findFacilityByOsmElement } from "@/lib/location/facility-osm-lookup";
import { resolveOsmPlace } from "@/lib/location/osm-place-resolver";
import { getGeocodeSearcher } from "@/lib/location/geocode-searcher";
import { DESTINATION_FACILITY_ID_PARAM } from "@/lib/location/facility-id";
import {
  DESTINATION_OSM_ID_PARAM,
  DESTINATION_OSM_TYPE_PARAM,
  ORIGIN_OSM_ID_PARAM,
  ORIGIN_OSM_TYPE_PARAM,
} from "../route-place-request";

jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("@/lib/api/rate-limit", () => ({ checkRateLimit: jest.fn(), getClientIp: (headers: Headers) => headers.get("x-forwarded-for") || "0.0.0.0" }));
jest.mock("../transit-service", () => ({ TransitService: { getInstance: jest.fn() } }));
jest.mock("@/lib/location/location-page-data", () => ({ loadLocationPageData: jest.fn() }));
jest.mock("@/lib/location/facility-osm-lookup", () => ({ findFacilityByOsmElement: jest.fn() }));
jest.mock("@/lib/location/osm-place-resolver", () => ({ resolveOsmPlace: jest.fn() }));
jest.mock("@/lib/location/geocode-searcher", () => ({ getGeocodeSearcher: jest.fn() }));

const process = jest.fn();
const reverse = jest.fn();
const params = new URLSearchParams({ origin: "35,139", destination: "36,140", time: "2026-07-18T09:30", isDeparture: "false", prioritizeSpeed: "true" });
const journey = { from: "始発", to: "終点", departure: "09:30", arrival: "10:00", duration: 30, route: "路線A", transfers: 0 };

const FACILITY_ID = "urn:uuid:00000000-0000-4000-8000-000000000001";
const facility = {
  id: FACILITY_ID,
  name: "千代田区役所",
  lat: 35.694,
  lng: 139.753,
  relatedPages: [],
  osmElement: { type: "node", id: 1 } as const,
  wheelchair: "yes" as const,
};

function facilitySearch(extra: Record<string, string> = {}): URLSearchParams {
  return new URLSearchParams({
    origin: "35,139",
    [DESTINATION_FACILITY_ID_PARAM]: FACILITY_ID,
    time: "2026-07-18T09:30",
    isDeparture: "true",
    prioritizeSpeed: "false",
    ...extra,
  });
}

function locationData(payload: unknown = { status: "success", categories: [{ category: "行政", categoryId: "1302", locations: [facility] }] }) {
  jest.mocked(loadLocationPageData).mockReturnValue(payload as never);
}

describe("サーバー経路検索", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    reverse.mockReturnValue("千代田区一ツ橋1丁目1番");
    jest.mocked(getGeocodeSearcher).mockReturnValue({ reverse } as never);
    jest.mocked(checkRateLimit).mockResolvedValue({ allowed: true });
    jest.mocked(TransitService.getInstance).mockReturnValue({ process } as unknown as TransitService);
    process.mockResolvedValue({ success: true, data: { journeys: [journey], stops: [] } });
    global.fetch = jest.fn();
    locationData();
  });
  it.each([0, 1])("直通・乗換を既存モデルへ変換する: transfers=%s", async (transfers) => {
    process.mockResolvedValue({ success: true, data: { journeys: [{ ...journey, transfers }], stops: [] } });
    const result = await searchRoutes(params, new Headers({ "x-forwarded-for": "a" }));
    expect(result).toEqual(expect.objectContaining({ status: "success", routeInfo: expect.objectContaining({ type: transfers ? "transfer" : "direct" }) }));
    expect(process).toHaveBeenCalledWith({ type: "route", origin: { lat: 35, lng: 139 }, destination: { lat: 36, lng: 140 }, time: "2026-07-18T09:30", isDeparture: false, prioritizeSpeed: true });
    expect(checkRateLimit).toHaveBeenCalledTimes(1);
    expect(global.fetch).not.toHaveBeenCalled();
    expect(JSON.parse(JSON.stringify(result))).toEqual(result);
    expect(loadLocationPageData).not.toHaveBeenCalled();
  });
  it("経路なしを成功結果として返す", async () => {
    process.mockResolvedValue({ success: true, data: { journeys: [], stops: [] } });
    expect(await searchRoutes(params, new Headers())).toEqual(expect.objectContaining({ status: "success", routeInfo: expect.objectContaining({ type: "none" }) }));
  });
  it("条件不正では計算しない", async () => {
    expect(await searchRoutes(new URLSearchParams(), new Headers())).toEqual({ status: "error", message: "検索条件が不足しているか、正しくありません。" });
    expect(process).not.toHaveBeenCalled();
  });
  it.each(["response", "throw"])("検索失敗をエラーとして返す: %s", async (kind) => {
    if (kind === "throw") process.mockRejectedValue(new Error("障害"));
    else process.mockResolvedValue({ success: false, error: "障害" });
    expect(await searchRoutes(params, new Headers())).toEqual({ status: "error", message: "経路検索に失敗しました。時間をおいて再度お試しください。" });
  });
  it("制限時は計算しない", async () => {
    jest.mocked(checkRateLimit).mockResolvedValue({ allowed: false, error: "制限" });
    expect(await searchRoutes(params, new Headers())).toEqual({ status: "limited" });
    expect(process).not.toHaveBeenCalled();
  });
  it("内部の検索関数はレート制限を数えない", async () => {
    const result = await searchRoutesCore(params);

    expect(result).toEqual(
      expect.objectContaining({ status: "success", routeInfo: expect.objectContaining({ type: "direct" }) }),
    );
    expect(checkRateLimit).not.toHaveBeenCalled();
    expect(process).toHaveBeenCalledTimes(1);
  });
  it("内部の検索関数は制限の状態に関係なく検索する", async () => {
    jest.mocked(checkRateLimit).mockResolvedValue({ allowed: false, error: "制限" });

    expect(await searchRoutesCore(params)).toEqual(
      expect.objectContaining({ status: "success" }),
    );
    expect(checkRateLimit).not.toHaveBeenCalled();
  });

  describe("地点行の表記", () => {
    it("座標の出発地と目的地を住所で表す", async () => {
      const result = await searchRoutes(params, new Headers());

      expect(result).toEqual(
        expect.objectContaining({
          status: "success",
          routeInfo: expect.objectContaining({
            originPlace: { role: "origin", label: "千代田区一ツ橋1丁目1番" },
            destinationPlace: {
              role: "destination",
              label: "千代田区一ツ橋1丁目1番",
            },
          }),
        }),
      );
      expect(reverse).toHaveBeenCalledTimes(2);
      expect(reverse).toHaveBeenCalledWith(35, 139);
      expect(reverse).toHaveBeenCalledWith(36, 140);
    });

    it("索引を読み込めないときも検索を成功させ、座標で表す", async () => {
      jest.mocked(getGeocodeSearcher).mockReturnValue(null);

      const result = await searchRoutes(params, new Headers());

      expect(result).toEqual(
        expect.objectContaining({
          status: "success",
          routeInfo: expect.objectContaining({
            originPlace: {
              role: "origin",
              label: "緯度: 35.000000, 経度: 139.000000",
            },
          }),
        }),
      );
    });
  });

  describe("施設IDで指定した目的地", () => {
    it("施設データの座標で検索し、同じ施設を結果へ渡す", async () => {
      const result = await searchRoutes(facilitySearch(), new Headers());

      expect(process).toHaveBeenCalledWith({
        type: "route",
        origin: { lat: 35, lng: 139 },
        destination: { lat: facility.lat, lng: facility.lng },
        time: "2026-07-18T09:30",
        isDeparture: true,
        prioritizeSpeed: false,
      });
      expect(result).toEqual(expect.objectContaining({ status: "success", facility }));
      expect(checkRateLimit).toHaveBeenCalledTimes(1);
      expect(loadLocationPageData).toHaveBeenCalledTimes(1);
    });

    it("施設名を主表示にし、住所を副表示にする", async () => {
      const result = await searchRoutes(facilitySearch(), new Headers());

      expect(result).toEqual(
        expect.objectContaining({
          status: "success",
          routeInfo: expect.objectContaining({
            destinationPlace: {
              role: "destination",
              label: "千代田区役所",
              address: "千代田区一ツ橋1丁目1番",
            },
          }),
        }),
      );
    });

    it.each([
      [
        "座標も一緒にある",
        `destination=36%2C140&${DESTINATION_FACILITY_ID_PARAM}=${encodeURIComponent(FACILITY_ID)}`,
      ],
      ["施設IDを空にして座標と併記する", "destination=36%2C140&" + DESTINATION_FACILITY_ID_PARAM + "="],
      ["施設IDが空である", DESTINATION_FACILITY_ID_PARAM + "="],
      ["施設IDを重複指定する", `${DESTINATION_FACILITY_ID_PARAM}=${encodeURIComponent(FACILITY_ID)}&${DESTINATION_FACILITY_ID_PARAM}=${encodeURIComponent(FACILITY_ID)}`],
      ["施設IDがurn:uuid形式ではない", `${DESTINATION_FACILITY_ID_PARAM}=kanda-city-office`],
    ])("%s場合は条件不正にして計算しない", async (_label, destination) => {
      const result = await searchRoutes(new URLSearchParams(`${destination}&origin=35%2C139&time=2026-07-18T09%3A30&isDeparture=true&prioritizeSpeed=false`), new Headers());

      expect(result).toEqual({ status: "error", message: expect.stringMatching(/[ぁ-んァ-ン一-龯]/u) });
      expect(process).not.toHaveBeenCalled();
      expect(checkRateLimit).toHaveBeenCalledTimes(1);
      expect(loadLocationPageData).not.toHaveBeenCalled();
    });

    it("該当する施設がない場合は計算しない", async () => {
      const result = await searchRoutes(facilitySearch(), new Headers());

      locationData({ status: "success", categories: [{ category: "行政", categoryId: "1302", locations: [{ ...facility, id: "urn:uuid:00000000-0000-4000-8000-000000000099" }] }] });
      const missing = await searchRoutes(facilitySearch(), new Headers());

      expect(result).toEqual(expect.objectContaining({ status: "success" }));
      expect(missing.status).toBe("error");
      if (missing.status !== "error") return;
      expect(missing.message).toMatch(/見つかりません/u);
      expect(process).toHaveBeenCalledTimes(1);
    });

    it("施設データを読み込めない場合は計算しない", async () => {
      locationData({ status: "error", error: new Error("ENOENT") });

      const result = await searchRoutes(facilitySearch(), new Headers());

      expect(result).toEqual({ status: "error", message: expect.stringMatching(/読み込み|取得/u) });
      expect(process).not.toHaveBeenCalled();
    });

    it("施設データの形式が不正な場合は計算しない", async () => {
      locationData({ status: "success", categories: [{ category: "行政", categoryId: "1302", locations: [{ ...facility, lat: "35" }] }] });

      const result = await searchRoutes(facilitySearch(), new Headers());

      expect(result).toEqual({ status: "error", message: expect.stringMatching(/形式|不正/u) });
      expect(process).not.toHaveBeenCalled();
    });
  });
});

describe("OSM要素で指定した目的地", () => {
  const element = { type: "node", id: 3851695361 } as const;

  function osmSearch(): URLSearchParams {
    return new URLSearchParams({
      origin: "35,139",
      [DESTINATION_OSM_TYPE_PARAM]: element.type,
      [DESTINATION_OSM_ID_PARAM]: String(element.id),
      time: "2026-07-18T09:30",
      isDeparture: "true",
      prioritizeSpeed: "false",
    });
  }

  beforeEach(() => {
    jest.clearAllMocks();
    reverse.mockReturnValue("千代田区一ツ橋1丁目1番");
    jest.mocked(getGeocodeSearcher).mockReturnValue({ reverse } as never);
    jest.mocked(checkRateLimit).mockResolvedValue({ allowed: true });
    jest.mocked(TransitService.getInstance).mockReturnValue({ process } as unknown as TransitService);
    process.mockResolvedValue({ success: true, data: { journeys: [journey], stops: [] } });
    global.fetch = jest.fn();
    jest.mocked(resolveOsmPlace).mockReturnValue({
      status: "success",
      name: "神田神社",
      lat: 35.7,
      lng: 139.77,
      wheelchair: "yes",
    });
    jest.mocked(findFacilityByOsmElement).mockReturnValue(null);
  });

  it("索引の座標で検索し、名前と車いすを結果へ渡す", async () => {
    const result = await searchRoutes(osmSearch(), new Headers());

    expect(process).toHaveBeenCalledWith({
      type: "route",
      origin: { lat: 35, lng: 139 },
      destination: { lat: 35.7, lng: 139.77 },
      time: "2026-07-18T09:30",
      isDeparture: true,
      prioritizeSpeed: false,
    });
    expect(result).toEqual(
      expect.objectContaining({
        status: "success",
        osmElement: element,
        osmDestination: { name: "神田神社", wheelchair: "yes" },
      }),
    );
    expect(loadLocationPageData).not.toHaveBeenCalled();
  });

  it("要素名を主表示にし、住所を副表示にする", async () => {
    const result = await searchRoutes(osmSearch(), new Headers());

    expect(result).toEqual(
      expect.objectContaining({
        status: "success",
        routeInfo: expect.objectContaining({
          destinationPlace: {
            role: "destination",
            label: "神田神社",
            address: "千代田区一ツ橋1丁目1番",
            labelFromLocationIndex: true,
          },
        }),
      }),
    );
  });

  it("同じ要素を指す施設データがあれば施設欄に切り替える", async () => {
    jest.mocked(findFacilityByOsmElement).mockReturnValue(facility);

    const result = await searchRoutes(osmSearch(), new Headers());

    expect(result).toEqual(
      expect.objectContaining({ status: "success", facility }),
    );
    if (result.status !== "success") return;
    expect(result.osmDestination).toBeUndefined();
  });

  it("索引にない要素は計算せず、読み込み失敗と区別する", async () => {
    jest.mocked(resolveOsmPlace).mockReturnValue({ status: "not-found" });
    const missing = await searchRoutes(osmSearch(), new Headers());

    jest.mocked(resolveOsmPlace).mockReturnValue({ status: "data-load-error" });
    const broken = await searchRoutes(osmSearch(), new Headers());

    expect(missing.status).toBe("error");
    expect(broken.status).toBe("error");
    if (missing.status !== "error" || broken.status !== "error") return;
    expect(missing.message).toMatch(/見つかりません/u);
    expect(broken.message).toMatch(/読み込み/u);
    expect(missing.message).not.toBe(broken.message);
    expect(process).not.toHaveBeenCalled();
    expect(checkRateLimit).toHaveBeenCalledTimes(2);
  });
});

describe("OSM要素で指定した出発地", () => {
  const element = { type: "node", id: 1420770185 } as const;

  function osmOriginSearch(): URLSearchParams {
    return new URLSearchParams({
      [ORIGIN_OSM_TYPE_PARAM]: element.type,
      [ORIGIN_OSM_ID_PARAM]: String(element.id),
      destination: "36,140",
      time: "2026-07-18T09:30",
      isDeparture: "true",
      prioritizeSpeed: "false",
    });
  }

  beforeEach(() => {
    jest.clearAllMocks();
    reverse.mockReturnValue("千代田区九段南1丁目2番");
    jest.mocked(getGeocodeSearcher).mockReturnValue({ reverse } as never);
    jest.mocked(checkRateLimit).mockResolvedValue({ allowed: true });
    jest.mocked(TransitService.getInstance).mockReturnValue({ process } as unknown as TransitService);
    process.mockResolvedValue({ success: true, data: { journeys: [journey], stops: [] } });
    global.fetch = jest.fn();
    jest.mocked(resolveOsmPlace).mockReturnValue({
      status: "success",
      name: "千代田区役所",
      lat: 35.694,
      lng: 139.753,
      wheelchair: "yes",
    });
  });

  it("索引の座標で検索し、地点行の主表示を要素名にする", async () => {
    const result = await searchRoutes(osmOriginSearch(), new Headers());

    expect(process).toHaveBeenCalledWith({
      type: "route",
      origin: { lat: 35.694, lng: 139.753 },
      destination: { lat: 36, lng: 140 },
      time: "2026-07-18T09:30",
      isDeparture: true,
      prioritizeSpeed: false,
    });
    expect(result).toEqual(
      expect.objectContaining({
        status: "success",
        routeInfo: expect.objectContaining({
          originPlace: {
            role: "origin",
            label: "千代田区役所",
            address: "千代田区九段南1丁目2番",
            labelFromLocationIndex: true,
          },
        }),
      }),
    );
    expect(loadLocationPageData).not.toHaveBeenCalled();
  });

  it("索引にない要素と読み込み失敗を区別し、どちらも計算しない", async () => {
    jest.mocked(resolveOsmPlace).mockReturnValue({ status: "not-found" });
    const missing = await searchRoutes(osmOriginSearch(), new Headers());

    jest.mocked(resolveOsmPlace).mockReturnValue({ status: "data-load-error" });
    const broken = await searchRoutes(osmOriginSearch(), new Headers());

    expect(missing.status).toBe("error");
    expect(broken.status).toBe("error");
    if (missing.status !== "error" || broken.status !== "error") return;
    expect(missing.message).toMatch(/出発地/u);
    expect(broken.message).toMatch(/読み込み/u);
    expect(missing.message).not.toBe(broken.message);
    expect(process).not.toHaveBeenCalled();
  });

  it("座標だけの出発地は従来どおり住所を主表示にする", async () => {
    const result = await searchRoutes(
      new URLSearchParams({
        origin: "35,139",
        destination: "36,140",
        time: "2026-07-18T09:30",
        isDeparture: "true",
        prioritizeSpeed: "false",
      }),
      new Headers(),
    );

    expect(result).toEqual(
      expect.objectContaining({
        status: "success",
        query: expect.objectContaining({ origin: { lat: 35, lng: 139 } }),
        routeInfo: expect.objectContaining({
          originPlace: {
            role: "origin",
            label: "千代田区九段南1丁目2番",
          },
        }),
      }),
    );
    expect(resolveOsmPlace).not.toHaveBeenCalled();
  });

  it("施設データが指す要素でも施設情報を結果へ渡さない", async () => {
    jest.mocked(findFacilityByOsmElement).mockReturnValue(facility);

    const result = await searchRoutes(osmOriginSearch(), new Headers());

    expect(result).toEqual(expect.objectContaining({ status: "success" }));
    if (result.status !== "success") return;
    expect(result.facility).toBeUndefined();
    expect(result.osmDestination).toBeUndefined();
    expect(result.osmElement).toBeUndefined();
    expect(findFacilityByOsmElement).not.toHaveBeenCalled();
  });
});

describe("徒歩の提案", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(getGeocodeSearcher).mockReturnValue({ reverse: jest.fn().mockReturnValue("千代田区一ツ橋1丁目1番") } as never);
    jest.mocked(checkRateLimit).mockResolvedValue({ allowed: true });
    jest.mocked(TransitService.getInstance).mockReturnValue({ process } as unknown as TransitService);
    global.fetch = jest.fn();
  });

  it("経路があれば徒歩の提案を結果に含める", async () => {
    process.mockResolvedValue({
      success: true,
      data: {
        journeys: [journey],
        stops: [],
        directWalkMeters: 700,
        directWalkHasSteps: false,
        directWalkHasSteepSlope: false,
      },
    });

    const result = await searchRoutes(params, new Headers());

    expect(result).toEqual(
      expect.objectContaining({
        status: "success",
        routeInfo: expect.objectContaining({
          directWalkMeters: 700,
        }),
      }),
    );
    if (result.status !== "success") return;
    expect(result.routeInfo.directWalkSuggestion).toEqual({
      walkMinutes: 21,
      walkMeters: 700,
    });
  });

  it("バスのほうが早ければ徒歩の提案を含めない", async () => {
    process.mockResolvedValue({
      success: true,
      data: { journeys: [{ ...journey, duration: 18 }], stops: [], directWalkMeters: 590 },
    });

    const result = await searchRoutes(params, new Headers());

    if (result.status !== "success") throw new Error("expected success");
    expect(result.routeInfo.directWalkSuggestion).toBeUndefined();
  });

  it("経路がなければ徒歩の提案を含めない", async () => {
    process.mockResolvedValue({
      success: true,
      data: { journeys: [], stops: [], directWalkMeters: 700 },
    });

    const result = await searchRoutes(params, new Headers());

    if (result.status !== "success") throw new Error("expected success");
    expect(result.routeInfo.directWalkSuggestion).toBeUndefined();
  });

  it("停留所まで遠すぎて検索しなかったときは徒歩の提案を含めない", async () => {
    process.mockResolvedValue({
      success: true,
      data: {
        journeys: [],
        stops: [],
        blockedBy: { field: "destination", meters: 939, limitMeters: 750 },
        directWalkMeters: 700,
      },
    });

    const result = await searchRoutes(params, new Headers());

    if (result.status !== "success") throw new Error("expected success");
    expect(result.routeInfo.directWalkSuggestion).toBeUndefined();
  });
});
