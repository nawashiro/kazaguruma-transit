import { resolveRoutePlace } from "../route-place-resolver";
import { getGeocodeSearcher } from "@/lib/location/geocode-searcher";

jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("@/lib/location/geocode-searcher", () => ({
  getGeocodeSearcher: jest.fn(),
}));

const POINT = { lat: 35.694123, lng: 139.752987 };
const reverse = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  reverse.mockReturnValue("千代田区麹町1丁目3番");
  jest.mocked(getGeocodeSearcher).mockReturnValue({ reverse } as never);
});

describe("地点表記の解決", () => {
  it("逆引きの住所を主表示にする", () => {
    expect(resolveRoutePlace("origin", POINT)).toEqual({
      role: "origin",
      label: "千代田区麹町1丁目3番",
    });
    expect(reverse).toHaveBeenCalledWith(POINT.lat, POINT.lng);
  });

  it("名前があるときは名前を主表示にし、住所を副表示にする", () => {
    expect(resolveRoutePlace("destination", POINT, "千代田区役所")).toEqual({
      role: "destination",
      label: "千代田区役所",
      address: "千代田区麹町1丁目3番",
    });
  });

  it("地点索引から得た名前にはルビ対象にしない目印を付ける", () => {
    expect(resolveRoutePlace("origin", POINT, "神田駅", true)).toEqual({
      role: "origin",
      label: "神田駅",
      address: "千代田区麹町1丁目3番",
      labelFromLocationIndex: true,
    });
  });

  it("範囲外の座標は緯度と経度を主表示にする", () => {
    reverse.mockReturnValue(null);

    expect(resolveRoutePlace("destination", POINT)).toEqual({
      role: "destination",
      label: "緯度: 35.694123, 経度: 139.752987",
    });
  });

  it("索引を読み込めないときも座標を主表示にして失敗しない", () => {
    jest.mocked(getGeocodeSearcher).mockReturnValue(null);

    expect(resolveRoutePlace("origin", POINT)).toEqual({
      role: "origin",
      label: "緯度: 35.694123, 経度: 139.752987",
    });
  });
});
