import { parseLocationAccessSheetRequest } from "../location-access-request";

const validRequest = {
  facilityName: "千代田区役所",
  stopName: "区役所前",
  walkMeters: 320,
  hasSteps: false,
  hasSteepSlope: true,
  stop: { lat: 35.6941, lon: 139.7532 },
  facility: { lat: 35.694, lng: 139.753 },
  path: [
    [139.7532, 35.6941],
    [139.753, 35.694],
  ],
};

describe("場所のアクセス紙面の要求", () => {
  it("名前、距離、両地点の座標と徒歩経路を受け付ける", () => {
    const result = parseLocationAccessSheetRequest(validRequest);

    expect(result.status).toBe("valid");
    if (result.status !== "valid") {
      return;
    }
    expect(result.request.facilityName).toBe("千代田区役所");
    expect(result.request.stopName).toBe("区役所前");
    expect(result.request.walkMeters).toBe(320);
    expect(result.request.hasSteps).toBe(false);
    expect(result.request.hasSteepSlope).toBe(true);
    expect(result.request.stop).toEqual({ lat: 35.6941, lon: 139.7532 });
    expect(result.request.path).toHaveLength(2);
  });

  it("折れ線を省いた要求も受け付け、経路を持たない", () => {
    const withoutPath = { ...validRequest, path: undefined };

    const result = parseLocationAccessSheetRequest(withoutPath);

    expect(result.status).toBe("valid");
    if (result.status !== "valid") {
      return;
    }
    expect(result.request.path).toBeUndefined();
  });

  it.each([
    ["施設名", { facilityName: "" }],
    ["バス停の名前", { stopName: "  " }],
    ["徒歩距離", { walkMeters: -1 }],
    ["徒歩距離の型", { walkMeters: "320" }],
    ["バス停の座標", { stop: { lat: Number.NaN, lon: 139.7532 } }],
    ["施設の座標", { facility: undefined }],
    ["折れ線の要素", { path: [[139.75]] }],
    ["折れ線の形", { path: "139.75,35.69" }],
  ])("%sが不正な要求を拒否する", (_label, override) => {
    const result = parseLocationAccessSheetRequest({
      ...validRequest,
      ...override,
    });

    expect(result.status).toBe("invalid");
  });

  it("要求そのものがオブジェクトでないとき拒否する", () => {
    expect(parseLocationAccessSheetRequest(null).status).toBe("invalid");
    expect(parseLocationAccessSheetRequest("{}").status).toBe("invalid");
  });
});
