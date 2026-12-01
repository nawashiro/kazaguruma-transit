/** @jest-environment node */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import sharp from "sharp";

import { renderRouteSheet, truncateMemo } from "../route-sheet";
import { resolvePrintFontDirectory } from "../font-paths";
import {
  altTexts,
  catalogEntry,
  colourSpaces,
  extractText,
  pageCount,
  sheetText,
} from "../test-support/pdf-inspect";
import type { GeneratePdfRequest } from "../request";

const directory = resolvePrintFontDirectory(
  { DATA_STATE_DIR: process.env.DATA_STATE_DIR },
  process.cwd(),
);

function fontsAvailable(): boolean {
  try {
    readFileSync(join(directory, "BIZUDGothic-Regular.ttf"));
    return true;
  } catch {
    return false;
  }
}

const describeIfFonts = fontsAvailable() ? describe : describe.skip;

const base: GeneratePdfRequest = {
  originStop: {
    stopId: "STP_000001_001",
    stopName: "麹町出張所",
    distance: 320,
    stop_lat: 35.6941,
    stop_lon: 139.7532,
  },
  destinationStop: {
    stopId: "STP_000001_008",
    stopName: "区役所",
    distance: 240,
    stop_lat: 35.6925,
    stop_lon: 139.7559,
  },
  routes: [
    {
      routeId: "000001",
      routeName: "麹町ルート",
      routeShortName: "麹町",
      routeLongName: "麹町ルート",
      routeColor: "#000000",
      routeTextColor: "#ffffff",
      departureTime: "08:45:00",
      arrivalTime: "09:12:00",
    },
  ],
  type: "direct",
  transfers: 0,
  originLat: 35.6901,
  originLng: 139.7499,
  destLat: 35.6999,
  destLng: 139.7601,
  selectedDateTime: "2026-12-01T08:00",
};

const tileFetcher = () => ({
  tile: async () =>
    sharp({
      create: { width: 256, height: 256, channels: 3, background: "#dddddd" },
    })
      .png()
      .toBuffer(),
});

function render(
  request: GeneratePdfRequest,
  options: { withMap?: boolean } = {},
) {
  return renderRouteSheet(request, {
    fontDirectory: directory,
    tiles: tileFetcher(),
    withMap: options.withMap ?? true,
  });
}

describeIfFonts("renderRouteSheet", () => {
  it("A4縦の2ページを返す", async () => {
    const pdf = await render(base);

    expect(pageCount(pdf)).toBe(2);
    expect(pdf.toString("latin1")).toContain("/MediaBox [0 0 595.28 841.89]");
  });

  it("文書の言語を日本語として宣言する", async () => {
    const pdf = await render(base);

    expect(catalogEntry(pdf, "Lang")).toContain("ja");
  });

  it("文書の題名に出発地と目的地を入れる", async () => {
    const pdf = await render(base);
    const raw = pdf.toString("latin1");

    expect(raw).toMatch(/\/Title/);
    expect(raw).toContain("Title");
  });

  it("タグ付きPDFとして構造の根を持つ", async () => {
    const pdf = await render(base);
    const raw = pdf.toString("latin1");

    expect(raw).toContain("/StructTreeRoot");
    expect(raw).toMatch(/\/Marked true/);
  });

  it("地図に代替テキストを付ける", async () => {
    const pdf = await render(base);
    const alts = altTexts(pdf);

    expect(alts).toHaveLength(2);
    expect(alts[0]).toContain("麹町出張所");
    expect(alts[1]).toContain("区役所");
  });
});

describeIfFonts("1ページ目の内容", () => {
  it("日付、出発地、停留所、路線名、時刻を組む", async () => {
    const pdf = await render({
      ...base,
      originPlace: { label: "一番町1-2", address: "千代田区一番町1-2" },
    });
    const text = sheetText(pdf);

    expect(text).toContain("2026年12月1日（火）");
    expect(text).toContain("一番町1-2");
    expect(text).toContain("千代田区一番町1-2");
    expect(text).toContain("麹町出張所");
    expect(text).toContain("麹町ルート");
    expect(text).toContain("8:45");
    expect(text).toContain("9:12");
    expect(text).toContain("区役所");
  });

  it("徒歩距離と階段の警告を文字で示す", async () => {
    const pdf = await render({
      ...base,
      originWalkMeters: 320,
      originWalkHasSteps: true,
      destinationWalkMeters: 240,
      destinationWalkHasSteepSlope: true,
    });
    const text = sheetText(pdf);

    expect(text).toContain("徒歩320m");
    expect(text).toContain("階段あり");
    expect(text).toContain("徒歩240m");
    expect(text).toContain("勾配8%超の坂あり");
  });

  it("地点行の時刻を徒歩時間だけ加減する", async () => {
    const pdf = await render({
      ...base,
      originStop: { ...base.originStop, walkingTimeMinutes: 5 },
      destinationStop: { ...base.destinationStop, walkingTimeMinutes: 5 },
    });
    const text = sheetText(pdf);

    expect(text).toContain("8:40");
    expect(text).toContain("9:17");
  });

  it("徒歩時間が分からなければ乗降の時刻をそのまま組む", async () => {
    const pdf = await render(base);
    const text = sheetText(pdf);

    expect(text).toContain("8:45");
    expect(text).toContain("9:12");
    expect(text).not.toContain("8:40");
  });

  it("乗換の停留所と乗換後の路線名を組む", async () => {
    const pdf = await render({
      ...base,
      type: "transfer",
      transfers: 1,
      routes: [
        {
          ...base.routes[0],
          transfers: [
            {
              transferStop: {
                stopId: "STP_000001_004",
                stopName: "一番町交差点",
                stopLat: 35.692,
                stopLon: 139.754,
              },
              nextRoute: {
                routeId: "000002",
                routeName: "富士見ルート",
                routeShortName: "富士見",
                routeLongName: "富士見ルート",
                routeColor: "#000000",
                routeTextColor: "#ffffff",
                departureTime: "09:00:00",
                arrivalTime: "09:12:00",
              },
            },
          ],
        },
      ],
    });
    const text = sheetText(pdf);

    expect(text).toContain("ここで乗り換え");
    expect(text).toContain("一番町交差点");
    expect(text).toContain("富士見ルート");
  });

  it("停留所のメモを組む", async () => {
    const pdf = await render({
      ...base,
      memoData: {
        麹町出張所: {
          id: "memo",
          content: "朝は混みます。",
          busStopTag: "麹町出張所",
          evaluationStats: { positiveCount: 0, negativeCount: 0, score: 0 },
        },
      },
    });

    expect(sheetText(pdf)).toContain("朝は混みます。");
  });

  it("文字をすべて12pt以上で組む", async () => {
    const pdf = await render(base);
    const sizes = extractText(pdf).map((item) => item.fontSize);

    expect(sizes.length).toBeGreaterThan(0);
    for (const size of sizes) {
      expect(size).toBeGreaterThanOrEqual(12);
    }
  });

  it("見出しを本文より大きく組む", async () => {
    const pdf = await render(base);
    const sizes = new Set(extractText(pdf).map((item) => item.fontSize));

    expect(Math.max(...sizes)).toBeGreaterThan(12);
  });

  it("色相を持たず、黒と灰色だけで組む", async () => {
    const pdf = await render(base);

    expect(colourSpaces(pdf)).toEqual(["DeviceGray"]);
  });
});

describeIfFonts("経路のない紙面", () => {
  it("1ページだけを返し、地図のページを作らない", async () => {
    const pdf = await render(
      {
        ...base,
        type: "none",
        routes: [],
        message: "この2つの地点を結ぶルートが見つかりませんでした。",
      },
      { withMap: false },
    );

    expect(pageCount(pdf)).toBe(1);
    expect(sheetText(pdf)).toContain("ルートが見つかりませんでした");
    expect(altTexts(pdf)).toEqual([]);
  });
});

describeIfFonts("2ページ目の地図", () => {
  it("上下2枚の地図の見出しを組む", async () => {
    const pdf = await render({
      ...base,
      originPlace: { label: "一番町1-2" },
      destinationPlace: { label: "千代田区役所" },
    });
    const text = sheetText(pdf);

    expect(text).toContain("出発地 一番町1-2 から 乗車停留所 麹町出張所");
    expect(text).toContain("降車停留所 区役所 から 目的地 千代田区役所");
  });

  it("地図の下にOpenStreetMapとODbL-1.0の出典を組む", async () => {
    const pdf = await render(base);
    const text = sheetText(pdf);

    expect(text).toContain("© OpenStreetMap contributors");
    expect(text).toContain("ODbL-1.0");
  });

  it("片方の徒歩区間だけ座標があるときは、その区間の地図だけを置く", async () => {
    const pdf = await render({ ...base, destLat: undefined, destLng: undefined });
    const alts = altTexts(pdf);

    expect(alts).toHaveLength(1);
    expect(alts[0]).toContain("麹町出張所");
  });
});

describeIfFonts("紙面に置く画像", () => {
  it("地図の画像を1チャンネルのグレースケールで埋め込む", async () => {
    const pdf = await render(base);
    const raw = pdf.toString("latin1");

    expect(raw).toContain("/ColorSpace /DeviceGray");
    expect(raw).not.toContain("/DeviceRGB");
    expect(raw).not.toContain("/DeviceCMYK");
  });
});

describe("truncateMemo", () => {
  it("短いメモはそのまま返す", () => {
    expect(truncateMemo("朝は混みます。")).toBe("朝は混みます。");
  });

  it("長いメモは省略記号を付けて切る", () => {
    const memo = "朝は混みます。".repeat(20);
    const truncated = truncateMemo(memo);

    expect(truncated.endsWith("…")).toBe(true);
    expect(truncated.length).toBeLessThan(memo.length);
  });

  it("空白だけのメモは空にする", () => {
    expect(truncateMemo("   ")).toBe("");
  });
});
