/** @jest-environment node */

import { extractToilets } from "../lib/toilet-extract";

const ITEMS = [
  {
    type: "node",
    id: 1,
    lat: 35.69,
    lon: 139.75,
    tags: { amenity: "toilets", wheelchair: "yes" },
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

describe("extractToilets", () => {
  it("amenity=toiletsのnodeとwayを拾う", async () => {
    const result = await extract();

    expect(result.toilets.map((toilet) => toilet.element)).toEqual([
      { type: "node", id: 1 },
      { type: "node", id: 4 },
      { type: "node", id: 5 },
      { type: "node", id: 6 },
      { type: "way", id: 20 },
    ]);
  });

  it("wayの位置は構成ノードの平均にする", async () => {
    const result = await extract();
    const way = result.toilets.find((toilet) => toilet.element.id === 20);

    expect(way?.lat).toBeCloseTo(35.698, 6);
    expect(way?.lng).toBeCloseTo(139.758, 6);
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
});
