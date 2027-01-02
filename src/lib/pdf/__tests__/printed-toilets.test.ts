/** @jest-environment node */

import { GLYPH_PLACEHOLDER } from "../icons";
import {
  TOILET_LEGEND,
  TOILET_LEGEND_GLYPHS,
  TOILET_LEGEND_TEXT,
  describePrintedToilets,
  resolvePrintedToilets,
  type PrintedToiletCandidate,
} from "../printed-toilets";
import type { ToiletWheelchair } from "@/lib/location/toilet-artifact";

const point = { lat: 35.69, lng: 139.75 };

function candidate(
  id: number,
  lat: number,
  lng: number,
  wheelchair: ToiletWheelchair = "yes",
  name: string | null = null,
): PrintedToiletCandidate {
  return {
    element: { type: "node", id },
    lat,
    lng,
    wheelchair,
    name,
  };
}

describe("resolvePrintedToilets", () => {
  it("2つの地点の選択をまとめ、同じトイレを1件にする", async () => {
    const result = await resolvePrintedToilets(
      [point, { lat: 35.691, lng: 139.751 }],
      async (position) =>
        position.lat === 35.69
          ? [
              candidate(1, 35.6901, 139.7501, "yes"),
              candidate(2, 35.6902, 139.7502, "no"),
            ]
          : [
              candidate(1, 35.6901, 139.7501, "yes"),
              candidate(3, 35.6903, 139.7503, "limited"),
            ],
    );

    expect(result.map((toilet) => toilet.element.id)).toEqual([1, 2, 3]);
    expect(result.map((toilet) => toilet.accessible)).toEqual([true, false, true]);
    expect(result[0]?.position).toEqual([139.7501, 35.6901]);
  });

  it("トイレが無ければ空を返す", async () => {
    const result = await resolvePrintedToilets([point], async () => []);

    expect(result).toEqual([]);
  });

  it("選択が例外になっても紙面を止めない", async () => {
    const result = await resolvePrintedToilets([point], async () => {
      throw new Error("徒歩ネットワークなし");
    });

    expect(result).toEqual([]);
  });

  it("未確認のトイレを車いすで利用できると扱わない", async () => {
    const result = await resolvePrintedToilets([point], async () => [
      candidate(4, 35.6904, 139.7504, null),
    ]);

    expect(result).toHaveLength(1);
    expect(result[0]?.accessible).toBe(false);
  });

  it("トイレの名前を結果へ渡す", async () => {
    const result = await resolvePrintedToilets([point], async () => [
      candidate(5, 35.6905, 139.7505, "yes", "公衆トイレA"),
      candidate(6, 35.6906, 139.7506, "no", null),
    ]);

    expect(result.map((toilet) => toilet.name)).toEqual([
      "公衆トイレA",
      null,
    ]);
  });
});

describe("印刷地図のトイレの文言", () => {
  it("凡例をトイレと車いす対応トイレの2項目にする", () => {
    expect(TOILET_LEGEND_TEXT).toBe("トイレ　車いす対応トイレ");
    expect(TOILET_LEGEND).toBe(
      `${GLYPH_PLACEHOLDER}トイレ　${GLYPH_PLACEHOLDER}車いす対応トイレ`,
    );
    expect(TOILET_LEGEND_GLYPHS).toEqual([
      { toilet: "plain" },
      { toilet: "accessible" },
    ]);
  });

  it("読み上げ名にトイレの件数と車いす対応の件数を入れる", () => {
    const text = describePrintedToilets([
      {
        element: { type: "node", id: 1 },
        position: [139.75, 35.69],
        accessible: true,
        name: null,
      },
      {
        element: { type: "node", id: 2 },
        position: [139.751, 35.691],
        accessible: false,
        name: null,
      },
    ]);

    expect(text).toContain("トイレが2件");
    expect(text).toContain("車いすで利用できるトイレが1件");
  });

  it("トイレの名前を読み上げ名に入れる", () => {
    const text = describePrintedToilets([
      {
        element: { type: "node", id: 1 },
        position: [139.75, 35.69],
        accessible: true,
        name: "公衆トイレA",
      },
      {
        element: { type: "node", id: 2 },
        position: [139.751, 35.691],
        accessible: false,
        name: null,
      },
    ]);

    expect(text).toContain("公衆トイレA");
    expect(text).not.toContain("null");
  });

  it("同じ名前を読み上げ名で繰り返さない", () => {
    const text = describePrintedToilets([
      {
        element: { type: "node", id: 1 },
        position: [139.75, 35.69],
        accessible: true,
        name: "公衆トイレA",
      },
      {
        element: { type: "node", id: 2 },
        position: [139.751, 35.691],
        accessible: false,
        name: "公衆トイレA",
      },
    ]);

    expect(text?.match(/公衆トイレA/g)).toHaveLength(1);
  });

  it("名前の無いトイレには名前を付けない", () => {
    const text = describePrintedToilets([
      {
        element: { type: "node", id: 1 },
        position: [139.75, 35.69],
        accessible: true,
        name: null,
      },
    ]);

    expect(text).toBe(
      "この地図には、トイレが1件あり、そのうち車いすで利用できるトイレが1件あります。",
    );
  });

  it("トイレが無ければ文言を付けない", () => {
    expect(describePrintedToilets([])).toBeUndefined();
  });
});
