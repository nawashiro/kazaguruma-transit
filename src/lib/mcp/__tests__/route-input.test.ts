jest.mock("server-only", () => ({}), { virtual: true });

import { normalizeRouteTime, parseRoutePlaceInput } from "../route-input";

describe("normalizeRouteTime", () => {
  it("日本時間の壁時計文字列はそのまま返す", () => {
    expect(normalizeRouteTime("2026-07-18T09:30")).toEqual({
      status: "ok",
      time: "2026-07-18T09:30",
    });
  });

  it("UTCの日時を日本時間の壁時計文字列へ直す", () => {
    expect(normalizeRouteTime("2026-07-18T00:30:00Z")).toEqual({
      status: "ok",
      time: "2026-07-18T09:30",
    });
  });

  it("日付をまたぐUTCの日時を日本時間の翌日にする", () => {
    expect(normalizeRouteTime("2026-07-17T15:30:00Z")).toEqual({
      status: "ok",
      time: "2026-07-18T00:30",
    });
  });

  it("オフセット付きの日時を日本時間へ直す", () => {
    expect(normalizeRouteTime("2026-07-18T10:30:00+09:00")).toEqual({
      status: "ok",
      time: "2026-07-18T10:30",
    });
    expect(normalizeRouteTime("2026-07-18T03:30:00+09:00")).toEqual({
      status: "ok",
      time: "2026-07-18T03:30",
    });
  });

  it("省略時は現在時刻の日本時間を使う", () => {
    const now = new Date("2026-07-17T15:30:00Z");

    expect(normalizeRouteTime(undefined, now)).toEqual({
      status: "ok",
      time: "2026-07-18T00:30",
    });
  });

  it.each([
    "2026-02-30T09:30",
    "2026-07-18 09:30",
    "",
    "not-a-date",
    "2026-13-01T09:30",
    "2026-07-18T25:00",
    "2026-07-18",
  ])("読めない日時をエラーにする: %s", (value) => {
    expect(normalizeRouteTime(value, new Date("2026-07-18T00:00:00Z")).status).toBe(
      "error",
    );
  });
});

describe("parseRoutePlaceInput", () => {
  it("座標・施設ID・OSM要素・場所名のそれぞれを受け付ける", () => {
    expect(
      parseRoutePlaceInput({ coordinates: { lat: 35.68, lng: 139.76 } }),
    ).toEqual({
      status: "ok",
      input: { kind: "coordinates", lat: 35.68, lng: 139.76 },
    });
    expect(
      parseRoutePlaceInput({
        facilityId: "urn:uuid:00000000-0000-4000-8000-000000000001",
      }),
    ).toEqual({
      status: "ok",
      input: {
        kind: "facility-id",
        facilityId: "urn:uuid:00000000-0000-4000-8000-000000000001",
      },
    });
    expect(
      parseRoutePlaceInput({ osmElement: { type: "node", id: 123 } }),
    ).toEqual({
      status: "ok",
      input: { kind: "osm-element", element: { type: "node", id: 123 } },
    });
    expect(parseRoutePlaceInput({ name: "千代田区役所" })).toEqual({
      status: "ok",
      input: { kind: "name", name: "千代田区役所" },
    });
  });

  it("複数の形式を同時に指定するとエラーにする", () => {
    expect(
      parseRoutePlaceInput({
        name: "千代田区役所",
        coordinates: { lat: 35.68, lng: 139.76 },
      }).status,
    ).toBe("error");
  });

  it("何も指定しなければエラーにする", () => {
    expect(parseRoutePlaceInput({}).status).toBe("error");
  });

  it("範囲外の座標をエラーにする", () => {
    expect(
      parseRoutePlaceInput({ coordinates: { lat: 95, lng: 139.76 } }).status,
    ).toBe("error");
    expect(
      parseRoutePlaceInput({ coordinates: { lat: 35.68, lng: NaN } }).status,
    ).toBe("error");
  });

  it("施設IDの形式が不正ならエラーにする", () => {
    expect(parseRoutePlaceInput({ facilityId: "kanda-city-office" }).status).toBe(
      "error",
    );
  });

  it("OSM要素の形式が不正ならエラーにする", () => {
    expect(
      parseRoutePlaceInput({
        osmElement: { type: "node", id: 0 },
      }).status,
    ).toBe("error");
    expect(
      parseRoutePlaceInput({
        osmElement: { type: "area", id: 1 },
      }).status,
    ).toBe("error");
  });

  it("空白だけの場所名をエラーにする", () => {
    expect(parseRoutePlaceInput({ name: "   " }).status).toBe("error");
  });
});
