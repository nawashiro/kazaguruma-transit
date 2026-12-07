import {
  OUTSIDE_SERVICE_AREA_WARNING,
  WALK_TOO_FAR_WARNING,
  hasWalkWarning,
  isOutsideServiceArea,
  isUnsearchablePlace,
  walkAccessLevel,
} from "../walk-access-level";

describe("walkAccessLevel", () => {
  it("警告線以下は通常、上限以下は遠い、上限を超えると遠すぎる", () => {
    expect(walkAccessLevel(500)).toBe("near");
    expect(walkAccessLevel(537)).toBe("far");
    expect(walkAccessLevel(750)).toBe("far");
    expect(walkAccessLevel(751)).toBe("tooFar");
    expect(walkAccessLevel(963)).toBe("tooFar");
  });
});

describe("hasWalkWarning", () => {
  it("徒歩距離が分からない候補には警告しない", () => {
    expect(hasWalkWarning(undefined)).toBe(false);
    expect(hasWalkWarning(500)).toBe(false);
    expect(hasWalkWarning(537)).toBe(true);
  });
});

describe("isOutsideServiceArea", () => {
  it("住所も徒歩距離も無い地点を範囲外とする", () => {
    expect(isOutsideServiceArea({ lat: 35.68, lng: 139.76 })).toBe(true);
    expect(isOutsideServiceArea({ lat: 35.68, lng: 139.76, address: "" })).toBe(true);
    expect(isOutsideServiceArea({ lat: 35.68, lng: 139.76, address: "  " })).toBe(true);
  });

  it("住所を持つ地点は範囲外としない", () => {
    expect(
      isOutsideServiceArea({ lat: 35.68, lng: 139.76, address: "千代田区皇居外苑2番" }),
    ).toBe(false);
  });

  it("徒歩距離を持てば住所が無くても範囲外としない", () => {
    expect(isOutsideServiceArea({ lat: 35.68, lng: 139.76, walkMeters: 939 })).toBe(false);
  });

  it("施設から選んだ徒歩距離のない地点は範囲外としない", () => {
    expect(
      isOutsideServiceArea({ lat: 35.694, lng: 139.753, address: "千代田区役所" }),
    ).toBe(false);
  });
});

describe("isUnsearchablePlace", () => {
  it("範囲外の地点は経路を検索できない", () => {
    expect(isUnsearchablePlace({ lat: 35.68, lng: 139.76 })).toBe(true);
  });

  it("バス停から750mを超える地点は経路を検索できない", () => {
    expect(
      isUnsearchablePlace({ lat: 35.68, lng: 139.76, address: "千代田区外神田三丁目1番", walkMeters: 751 }),
    ).toBe(true);
    expect(
      isUnsearchablePlace({ lat: 35.68, lng: 139.76, address: "千代田区外神田三丁目1番", walkMeters: 939 }),
    ).toBe(true);
  });

  it("750m以内の地点は経路を検索できる", () => {
    expect(
      isUnsearchablePlace({ lat: 35.68, lng: 139.76, address: "千代田区外神田三丁目1番", walkMeters: 750 }),
    ).toBe(false);
    expect(
      isUnsearchablePlace({ lat: 35.68, lng: 139.76, address: "千代田区外神田三丁目1番", walkMeters: 320 }),
    ).toBe(false);
  });

  it("徒歩距離を持たない施設の地点は経路を検索できる", () => {
    expect(
      isUnsearchablePlace({ lat: 35.694, lng: 139.753, address: "千代田区役所" }),
    ).toBe(false);
  });
});

describe("警告の文言", () => {
  it("遠すぎの警告文と範囲外の警告を持つ", () => {
    expect(WALK_TOO_FAR_WARNING).toBe("ここから行くには遠すぎます！");
    expect(OUTSIDE_SERVICE_AREA_WARNING.badge).toBe("千代田区の範囲外");
    expect(OUTSIDE_SERVICE_AREA_WARNING.description).toBe(
      "千代田区の外の地点は経路を検索できません。住所か建物名で地点を選び直してください。",
    );
  });
});
