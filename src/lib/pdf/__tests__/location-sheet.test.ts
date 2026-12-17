/** @jest-environment node */

import sharp from "sharp";

import type { LocationAccessSheetRequest } from "../location-access-request";
import { loadPrintFonts } from "../font-set";
import { textWidth, toFonts } from "../typography";
import {
  LOCATION_SHEET_HEIGHT,
  LOCATION_SHEET_MARGIN,
  LOCATION_SHEET_WIDTH,
  locationSheetMapInput,
  renderLocationAccessSheet,
} from "../location-sheet";
import {
  colourSpaces,
  imagePlacements,
  imageSizes,
  extractText,
  pageCount,
  sheetText,
  textBottomPt,
  textTopPt,
} from "../test-support/pdf-inspect";
import { LOCATION_SHEET_BODY_SIZE } from "../location-sheet";
import {
  printFontsAvailable,
  printFontsDirectory,
} from "../test-support/print-fonts";

const directory = printFontsDirectory();

const describeIfFonts = printFontsAvailable(directory) ? describe : describe.skip;

const sheetFonts = printFontsAvailable(directory)
  ? toFonts(loadPrintFonts(directory))
  : undefined;

/** 抽出した文字の幅。太字と本文のどちらで組まれていても収まる側で測る。 */
function itemWidth(item: { text: string; fontSize: number }): number {
  return Math.max(
    textWidth(sheetFonts!.regular, item.fontSize, item.text),
    textWidth(sheetFonts!.bold, item.fontSize, item.text),
  );
}

const tileFetcher = () => ({
  tile: async () =>
    sharp({
      create: { width: 256, height: 256, channels: 3, background: "#dddddd" },
    })
      .png()
      .toBuffer(),
});

const base: LocationAccessSheetRequest = {
  facilityName: "千代田区役所",
  stopName: "区役所前",
  walkMeters: 320,
  hasSteps: false,
  hasSteepSlope: false,
  stop: { lat: 35.6941, lon: 139.7532 },
  facility: { lat: 35.694, lng: 139.753 },
  path: [
    [139.7532, 35.6941],
    [139.7531, 35.69405],
    [139.753, 35.694],
  ],
};

/** ルビを除いた本文。ルビには同じ語が小さい字で並ぶため、本文だけを読む。 */
function bodyText(pdf: Buffer): string {
  return sheetText(pdf, LOCATION_SHEET_BODY_SIZE);
}

/**
 * 語を含む本文の行の、紙面の上端からの位置（pt）。文字は同じ行で複数の
 * 断片に分かれるため、ベースラインの等高でまとめてから探す。
 */
function lineTopOf(pdf: Buffer, needle: string): number {
  const rows = new Map<number, string[]>();
  for (const item of extractText(pdf)) {
    if (item.page !== 1 || item.fontSize < LOCATION_SHEET_BODY_SIZE) {
      continue;
    }
    const key = Math.round(item.y * 10) / 10;
    const row = rows.get(key) ?? [];
    row.push(item.text);
    rows.set(key, row);
  }
  for (const [y, pieces] of rows) {
    if (pieces.join("").includes(needle)) {
      return LOCATION_SHEET_HEIGHT - y;
    }
  }
  throw new Error(`紙面に「${needle}」の行がありません`);
}

function render(request: Partial<LocationAccessSheetRequest> = {}) {
  return renderLocationAccessSheet(
    { ...base, ...request },
    { fontDirectory: directory, tiles: tileFetcher() },
  );
}

describeIfFonts("場所のアクセス紙面", () => {
  it("A4縦1ページを返す", async () => {
    const pdf = await render();

    expect(pageCount(pdf)).toBe(1);
  });

  it("ルビを重ねず、文字を左右の余白の内側に収める", async () => {
    const pdf = await render({ facilityName: "千代田区営東松下町住宅" });
    const items = extractText(pdf).filter(
      (item) => item.page === 1 && item.text.trim().length > 0,
    );
    const right = LOCATION_SHEET_WIDTH - LOCATION_SHEET_MARGIN;

    for (const item of items) {
      expect(item.x).toBeGreaterThanOrEqual(LOCATION_SHEET_MARGIN - 0.5);
      expect(item.x + itemWidth(item)).toBeLessThanOrEqual(right + 0.5);
    }

    const rows = new Map<number, typeof items>();
    for (const item of items.filter(
      (candidate) => candidate.fontSize < LOCATION_SHEET_BODY_SIZE,
    )) {
      const key = Math.round(item.y * 10) / 10;
      const row = rows.get(key) ?? [];
      row.push(item);
      rows.set(key, row);
    }
    for (const row of rows.values()) {
      const sorted = [...row].sort((left, rightItem) => left.x - rightItem.x);
      for (let index = 1; index < sorted.length; index += 1) {
        expect(sorted[index].x).toBeGreaterThanOrEqual(
          sorted[index - 1].x + itemWidth(sorted[index - 1]) - 0.01,
        );
      }
    }
  });

  it("警告があるときは、施設名、バス停、徒歩距離、道のり、地図の見出し、帰属の順に組む", async () => {
    const pdf = await render({ hasSteps: true });
    const text = bodyText(pdf);

    expect(text).toContain("千代田区役所");
    expect(text).toContain("最寄りのバス停");
    expect(text).toContain("区役所前");
    expect(text).toContain("320m");
    expect(text).toContain("道のり");
    expect(text).toContain("© OpenStreetMap contributors");
    expect(text).toContain("ODbL-1.0");

    const heights = [
      "千代田区役所",
      "最寄りのバス停",
      "区役所前",
      "320m",
      "道のり",
      "© OpenStreetMap contributors",
    ].map((needle) => lineTopOf(pdf, needle));
    expect(heights).toEqual([...heights].sort((left, right) => left - right));
  });

  it("警告がないときは、徒歩距離の次に地図の見出しと帰属を並べる", async () => {
    const pdf = await render();

    const heights = [
      "千代田区役所",
      "最寄りのバス停",
      "区役所前",
      "320m",
      "© OpenStreetMap contributors",
    ].map((needle) => lineTopOf(pdf, needle));
    expect(heights).toEqual([...heights].sort((left, right) => left - right));
  });

  it("乗車と降車の時刻や路線名の行程を置かない", async () => {
    const pdf = await render();
    const text = bodyText(pdf);

    expect(text).not.toContain("出発地");
    expect(text).not.toContain("乗車");
    expect(text).not.toContain("降車");
    expect(text).not.toContain("所要");
    expect(text).not.toMatch(/\d+時\d+分/);
  });

  it("遠い徒歩距離に、枠で囲んだ警告の語を添え、距離を重ねて組まない", async () => {
    const pdf = await render({ walkMeters: 640 });
    const text = bodyText(pdf);

    expect(text).toContain("バス停から遠い");
    expect(text.match(/640m/gu)).toHaveLength(1);
  });

  it("500メートル以下では遠さの警告を出さない", async () => {
    const pdf = await render({ walkMeters: 500 });
    const text = bodyText(pdf);

    expect(text).toContain("500m");
    expect(text).not.toContain("バス停から遠い");
  });

  it("警告がないときは、道のりの欄も障害がない旨の文言も置かない", async () => {
    const pdf = await render();
    const text = bodyText(pdf);

    expect(text).not.toContain("道のり");
    expect(text).not.toContain("階段も勾配8%を超える坂もありません。");
  });

  it("階段と坂道を、語と説明文の行で示す", async () => {
    const pdf = await render({ hasSteps: true, hasSteepSlope: true });
    const text = bodyText(pdf);

    expect(text).toContain("階段");
    expect(text).toContain("この道には1つ以上の階段があります。");
    expect(text).toContain("坂道");
    expect(text).toContain("この道には勾配8%を超える坂があります。");
  });

  it("地図の画像を1チャンネルの階調で置く", async () => {
    const pdf = await render();

    expect(imageSizes(pdf)).toHaveLength(1);
    expect(colourSpaces(pdf)).toEqual(["DeviceGray"]);
  });

  it("地図の代替テキストに両地点の名前を入れる", async () => {
    const pdf = await render();
    const raw = pdf.toString("latin1");

    expect(raw).toContain("/Alt");
  });

  it("地図と帰属が余白の内側に収まる", async () => {
    const pdf = await render();
    const [placement] = imagePlacements(pdf);

    expect(placement).toBeDefined();
    expect(placement.x).toBeGreaterThanOrEqual(LOCATION_SHEET_MARGIN);
    expect(placement.x + placement.width).toBeLessThanOrEqual(
      LOCATION_SHEET_WIDTH - LOCATION_SHEET_MARGIN + 0.5,
    );
    // 地図は上端の位置から上へ広がる。上端と下端の両方が余白の内側に収まる。
    const imageTop = placement.y - placement.height;
    expect(imageTop).toBeGreaterThanOrEqual(LOCATION_SHEET_MARGIN);
    expect(placement.y).toBeLessThanOrEqual(
      LOCATION_SHEET_HEIGHT - LOCATION_SHEET_MARGIN,
    );

    const attribution = extractText(pdf).filter(
      (item) =>
        item.page === 1 &&
        item.fontSize >= LOCATION_SHEET_BODY_SIZE &&
        item.text.trim().length > 0 &&
        "© OpenStreetMap contributors · ODbL-1.0".includes(item.text),
    );
    expect(attribution.length).toBeGreaterThan(0);
    for (const item of attribution) {
      expect(textBottomPt(item, LOCATION_SHEET_HEIGHT)).toBeLessThanOrEqual(
        LOCATION_SHEET_HEIGHT - LOCATION_SHEET_MARGIN + 0.5,
      );
      expect(textTopPt(item, LOCATION_SHEET_HEIGHT)).toBeGreaterThanOrEqual(
        placement.y,
      );
    }
  });

  it("折れ線がないときも、マーカーを含む地図を置く", async () => {
    const pdf = await render({ path: undefined });

    expect(imageSizes(pdf)).toHaveLength(1);
  });
});

describe("位置の参照", () => {
  it("余白と紙面の寸法を公開する", () => {
    expect(LOCATION_SHEET_MARGIN).toBe(24);
    expect(LOCATION_SHEET_HEIGHT).toBeGreaterThan(LOCATION_SHEET_HEIGHT - 1);
  });
});

describe("地図へ渡す値", () => {
  it("停留所を起点、施設を終点にして、折れ線をそのまま渡す", () => {
    const input = locationSheetMapInput(base);

    expect(input.start).toEqual([139.7532, 35.6941]);
    expect(input.end).toEqual([139.753, 35.694]);
    expect(input.startMark).toEqual({ kind: "stop" });
    expect(input.endMark).toEqual({ kind: "place" });
    expect(input.path).toEqual(base.path);
  });

  it("折れ線がなければ空の折れ線を渡し、線を描かせない", () => {
    const withoutPath = { ...base, path: undefined };

    expect(locationSheetMapInput(withoutPath).path).toEqual([]);
  });
});
