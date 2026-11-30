import { findFacilityByOsmElement } from "../facility-osm-lookup";
import { resolveOsmDestination } from "../osm-destination-resolver";

jest.mock("server-only", () => ({}), { virtual: true });

describe("OSM要素の目的地解決", () => {
  it("千代田区役所の要素を索引から解決する", () => {
    expect(
      resolveOsmDestination({ type: "node", id: 1420770185 }),
    ).toEqual({
      status: "success",
      name: "千代田区役所",
      lat: expect.any(Number),
      lng: expect.any(Number),
      wheelchair: "yes",
    });
  });

  it("索引にない要素は見つからないものとして返す", () => {
    expect(resolveOsmDestination({ type: "node", id: 1 })).toEqual({
      status: "not-found",
    });
  });
});

describe("要素からの施設データの逆引き", () => {
  it("施設データが指す要素から同じレコードを引く", () => {
    const facility = findFacilityByOsmElement({
      type: "node",
      id: 1420770185,
    });

    expect(facility).toMatchObject({
      name: "千代田区役所",
      osmElement: { type: "node", id: 1420770185 },
      wheelchair: "yes",
    });
    expect(facility?.id).toMatch(/^urn:uuid:/u);
  });

  it("施設データが指さない要素には対応を返さない", () => {
    expect(findFacilityByOsmElement({ type: "node", id: 1 })).toBeNull();
  });
});
