/** @jest-environment node */

import { extractToilets } from "../lib/toilet-extract";

const ITEMS = [
  {
    type: "node",
    id: 1,
    lat: 35.69,
    lon: 139.75,
    tags: { amenity: "toilets", wheelchair: "yes", name: "公衆トイレA" },
  },
  {
    type: "node",
    id: 2,
    lat: 35.691,
    lon: 139.751,
    tags: { amenity: "toilets", access: "private" },
  },
  {
    type: "node",
    id: 3,
    lat: 35.692,
    lon: 139.752,
    tags: { amenity: "toilets", access: "no" },
  },
  {
    type: "node",
    id: 4,
    lat: 35.693,
    lon: 139.753,
    tags: {
      amenity: "toilets",
      access: "customers",
      fee: "yes",
      "toilets:wheelchair": "limited",
    },
  },
  {
    type: "node",
    id: 5,
    lat: 35.694,
    lon: 139.754,
    tags: {
      amenity: "toilets",
      wheelchair: "no",
      "toilets:wheelchair": "yes",
    },
  },
  {
    type: "node",
    id: 6,
    lat: 35.695,
    lon: 139.755,
    tags: {
      amenity: "toilets",
      wheelchair: "maybe",
      "toilets:wheelchair": "yes",
    },
  },
  { type: "node", id: 7, lat: 35.696, lon: 139.756, tags: { amenity: "cafe" } },
  {
    type: "node",
    id: 8,
    lat: 35.6965,
    lon: 139.7565,
    tags: {
      amenity: "cafe",
      name: "カフェテスト",
      toilets: "yes",
      wheelchair: "yes",
      access: "customers",
      fee: "yes",
    },
  },
  {
    type: "node",
    id: 9,
    lat: 35.6967,
    lon: 139.7567,
    tags: { railway: "station", name: "駅テスト", "toilets:wheelchair": "yes" },
  },
  {
    type: "node",
    id: 12,
    lat: 35.6969,
    lon: 139.7569,
    tags: {
      amenity: "restaurant",
      name: "レストラン",
      "toilets:access": "customers",
      "toilets:wheelchair": "limited",
      "toilets:fee": "yes",
      wheelchair: "no",
      access: "private",
      fee: "no",
    },
  },
  {
    type: "node",
    id: 13,
    lat: 35.6971,
    lon: 139.7571,
    tags: { amenity: "restaurant", toilets: "yes", "toilets:access": "private" },
  },
  {
    type: "node",
    id: 14,
    lat: 35.6973,
    lon: 139.7573,
    tags: { amenity: "restaurant", toilets: "yes", "toilets:access": "no" },
  },
  { type: "node", id: 15, lat: 35.6975, lon: 139.7575, tags: { shop: "convenience", toilets: "no" } },
  { type: "node", id: 16, lat: 35.6977, lon: 139.7577, tags: { shop: "convenience", toilets: "separate" } },
  {
    type: "node",
    id: 17,
    lat: 35.6979,
    lon: 139.7579,
    tags: { amenity: "community_centre", name: "公民館", "toilets:access": "yes" },
  },
  { type: "node", id: 10, lat: 35.697, lon: 139.757 },
  { type: "node", id: 11, lat: 35.699, lon: 139.759 },
  {
    type: "way",
    id: 20,
    refs: [10, 11],
    tags: { amenity: "toilets", wheelchair: "limited" },
  },
  {
    type: "way",
    id: 21,
    refs: [999],
    tags: { amenity: "toilets", wheelchair: "yes" },
  },
  {
    type: "way",
    id: 22,
    refs: [10, 11],
    tags: { building: "yes", name: "駅ビル", toilets: "yes", "toilets:wheelchair": "no" },
  },
  {
    type: "relation",
    id: 30,
    members: [{ type: "node", id: 1 }],
    tags: { amenity: "toilets", wheelchair: "yes" },
  },
];

async function extract(items: unknown[] = ITEMS, bounds?: Parameters<typeof extractToilets>[1]) {
  return extractToilets(
    (async function* () {
      yield items;
    })(),
    bounds,
  );
}

const CLASSIFICATION_ITEMS = [
  {
    type: "node",
    id: 101,
    lat: 35.69,
    lon: 139.75,
    tags: { amenity: "toilets", access: "customers", fee: "yes" },
  },
  {
    type: "node",
    id: 102,
    lat: 35.691,
    lon: 139.751,
    tags: {
      amenity: "library",
      toilets: "yes",
      access: "private",
      fee: "no",
    },
  },
  {
    type: "node",
    id: 103,
    lat: 35.692,
    lon: 139.752,
    tags: { shop: "convenience", toilets: "yes", access: "private" },
  },
  {
    type: "node",
    id: 104,
    lat: 35.693,
    lon: 139.753,
    tags: { amenity: "restaurant", toilets: "yes", access: "public", fee: "no" },
  },
  {
    type: "node",
    id: 105,
    lat: 35.694,
    lon: 139.754,
    tags: { leisure: "park", toilets: "yes" },
  },
  {
    type: "node",
    id: 106,
    lat: 35.695,
    lon: 139.755,
    tags: { railway: "station", toilets: "yes" },
  },
  {
    type: "node",
    id: 107,
    lat: 35.696,
    lon: 139.756,
    tags: { amenity: "library", shop: "convenience", toilets: "yes" },
  },
];

describe("extractToilets", () => {
  it("amenity=toiletsとtoiletsタグのnodeとwayを拾う", async () => {
    const result = await extract();

    expect(result.toilets.map((toilet) => toilet.element)).toEqual([
      { type: "node", id: 1 },
      { type: "node", id: 4 },
      { type: "node", id: 5 },
      { type: "node", id: 6 },
      { type: "node", id: 8 },
      { type: "node", id: 9 },
      { type: "node", id: 12 },
      { type: "node", id: 17 },
      { type: "way", id: 20 },
      { type: "way", id: 22 },
    ]);
  });

  it("toilets=noとtoilets=separateの地物を拾わない", async () => {
    const result = await extract();

    expect(result.toilets.map((toilet) => toilet.element.id)).not.toContain(15);
    expect(result.toilets.map((toilet) => toilet.element.id)).not.toContain(16);
  });

  it("紐づくトイレは宿主の属性を使わずtoilets:*だけを使う", async () => {
    const result = await extract();
    const byId = new Map(result.toilets.map((toilet) => [toilet.element.id, toilet]));

    expect(byId.get(8)).toMatchObject({
      wheelchair: null,
      accessCustomers: false,
      fee: false,
      name: "カフェテスト",
    });
    expect(byId.get(9)).toMatchObject({
      wheelchair: "yes",
      accessCustomers: false,
      fee: false,
      name: "駅テスト",
    });
    expect(byId.get(12)).toMatchObject({
      wheelchair: "limited",
      accessCustomers: true,
      fee: true,
      name: "レストラン",
    });
    expect(byId.get(22)).toMatchObject({
      wheelchair: "no",
      accessCustomers: false,
      fee: false,
      name: "駅ビル",
    });
    expect(byId.get(17)).toMatchObject({
      wheelchair: null,
      accessCustomers: false,
      fee: false,
      name: "公民館",
    });
  });

  it("紐づくトイレのtoilets:accessがprivateかnoなら除く", async () => {
    const result = await extract();

    expect(result.toilets.map((toilet) => toilet.element.id)).not.toContain(13);
    expect(result.toilets.map((toilet) => toilet.element.id)).not.toContain(14);
  });

  it("名前を生成物へ書き、名前が無ければnullにする", async () => {
    const result = await extract();
    const byId = new Map(result.toilets.map((toilet) => [toilet.element.id, toilet]));

    expect(byId.get(1)?.name).toBe("公衆トイレA");
    expect(byId.get(9)?.name).toBe("駅テスト");
    expect(byId.get(4)?.name).toBeNull();
  });

  it("wayの位置は構成ノードの平均にする", async () => {
    const result = await extract();
    const way = result.toilets.find((toilet) => toilet.element.id === 20);

    expect(way?.lat).toBeCloseTo(35.698, 6);
    expect(way?.lng).toBeCloseTo(139.758, 6);
    const attachedWay = result.toilets.find((toilet) => toilet.element.id === 22);
    expect(attachedWay?.lat).toBeCloseTo(35.698, 6);
    expect(attachedWay?.lng).toBeCloseTo(139.758, 6);
  });

  it("accessがprivateとnoのトイレを除く", async () => {
    const result = await extract();

    expect(result.toilets.map((toilet) => toilet.element.id)).not.toContain(2);
    expect(result.toilets.map((toilet) => toilet.element.id)).not.toContain(3);
  });

  it("access=customersとfee=yesを真偽値で持つ", async () => {
    const result = await extract();
    const entry = result.toilets.find((toilet) => toilet.element.id === 4);

    expect(entry).toMatchObject({ accessCustomers: true, fee: true });
  });

  it("wheelchairを優先し、無ければtoilets:wheelchairを使う", async () => {
    const result = await extract();
    const byId = new Map(
      result.toilets.map((toilet) => [toilet.element.id, toilet.wheelchair]),
    );

    expect(byId.get(1)).toBe("yes");
    expect(byId.get(4)).toBe("limited");
    expect(byId.get(5)).toBe("no");
    expect(byId.get(6)).toBeNull();
    expect(byId.get(20)).toBe("limited");
  });

  it("relationと位置の分からないwayを拾わない", async () => {
    const result = await extract();

    expect(result.toilets.map((toilet) => toilet.element.id)).not.toContain(30);
    expect(result.toilets.map((toilet) => toilet.element.id)).not.toContain(21);
  });

  it("指定した範囲の外にあるトイレを拾わない", async () => {
    const result = await extract(ITEMS, {
      minLat: 35.689,
      maxLat: 35.6915,
      minLng: 139.749,
      maxLng: 139.7515,
    });

    expect(result.toilets.map((toilet) => toilet.element.id)).toEqual([1]);
  });

  it("宿主種別を単独・公共施設・コンビニ・その他に分類する", async () => {
    const result = await extract(CLASSIFICATION_ITEMS);
    const byId = new Map(
      result.toilets.map((toilet) => [toilet.element.id, toilet.hostKind]),
    );

    expect(byId.get(101)).toBe("standalone");
    expect(byId.get(102)).toBe("public");
    expect(byId.get(103)).toBe("convenience");
    expect(byId.get(104)).toBe("other");
    expect(byId.get(105)).toBe("public");
    expect(byId.get(106)).toBe("public");
    expect(byId.get(107)).toBe("public");
  });

  it("宿主のaccessとfeeを宿主種別の根拠にしない", async () => {
    const result = await extract(CLASSIFICATION_ITEMS);
    const byId = new Map(
      result.toilets.map((toilet) => [toilet.element.id, toilet.hostKind]),
    );

    expect(byId.get(102)).toBe("public");
    expect(byId.get(103)).toBe("convenience");
    expect(byId.get(104)).toBe("other");
  });
});
