/** @jest-environment node */

import sharp from "sharp";

import { loadPrintFonts } from "../font-set";
import { textWidth, toFonts } from "../typography";
import { renderRouteSheet } from "../route-sheet";
import {
  altTexts,
  catalogEntry,
  colourSpaces,
  contentLines,
  contentRects,
  embeddedImages,
  extractText,
  imagePlacements,
  imageSizes,
  pageCount,
  rubyText,
  sheetText,
  structureCount,
  textBottomPt,
  textTopPt,
} from "../test-support/pdf-inspect";
import {
  SHEET_BODY_SIZE,
  SHEET_HEIGHT,
  SHEET_MARGIN,
  SHEET_WIDTH,
} from "../route-sheet";
import type { GeneratePdfRequest } from "../request";
import type { TileSource } from "../map-image";
import { MARKER_DIAMETER } from "../icons";
import { mapViewport, projectToViewport } from "../map-projection";
import {
  PRINTED_TOILET_NAME_GAP,
  layoutPrintedToiletName,
  printedToiletLabelExtents,
} from "../printed-toilet-labels";
import {
  TOILET_LEGEND_TEXT,
  type PrintedToiletCandidate,
  type PrintedToiletResolver,
} from "../printed-toilets";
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

/** 読みを表す文字か。本文の下限より小さい文字をルビとみなす。 */
function isRuby(item: { fontSize: number; text: string }): boolean {
  return item.text.trim().length > 0 && item.fontSize < SHEET_BODY_SIZE;
}

/**
 * 本文の行を、同じベースラインの文字をまとめて返す。ルビと印を除き、
 * 折り返しで分かれた連なりを1つの行として読む。
 */
function bodyLines(pdf: Buffer, page = 1): Array<{ y: number; x: number; text: string }> {
  const items = extractText(pdf).filter(
    (item) => item.page === page && !isRuby(item),
  );
  const rows = new Map<number, { y: number; x: number; text: string }[]>();
  for (const item of items) {
    const key = Math.round(item.y * 10) / 10;
    const row = rows.get(key) ?? [];
    row.push({ y: item.y, x: item.x, text: item.text });
    rows.set(key, row);
  }
  return [...rows.values()]
    .map((row) => {
      const sorted = row.sort((left, right) => left.x - right.x);
      return {
        y: sorted[0].y,
        x: sorted[0].x,
        text: sorted.map((item) => item.text).join(""),
      };
    })
    .sort((left, right) => right.y - left.y);
}

function render(
  request: GeneratePdfRequest,
  options: {
    withMap?: boolean;
    resolveToilets?: PrintedToiletResolver;
    tiles?: TileSource;
  } = {},
) {
  return renderRouteSheet(request, {
    fontDirectory: directory,
    tiles: options.tiles ?? tileFetcher(),
    withMap: options.withMap ?? true,
    resolveToilets: options.resolveToilets ?? (async () => []),
  });
}

function toiletCandidate(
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

type ToiletWheelchair = "yes" | "limited" | "no" | null;

function textRows(pdf: Buffer, page: number) {
  const items = extractText(pdf).filter(
    (item) =>
      item.page === page && !isRuby(item) && item.text.trim().length > 0,
  );
  const rows = new Map<number, typeof items>();
  for (const item of items) {
    const key = Math.round(item.y * 10) / 10;
    rows.set(key, [...(rows.get(key) ?? []), item]);
  }
  return [...rows.values()]
    .map((row) => {
      const sorted = [...row].sort((left, right) => left.x - right.x);
      return {
        text: sorted.map((item) => item.text).join(""),
        top: Math.min(
          ...sorted.map((item) => textTopPt(item, SHEET_HEIGHT)),
        ),
        bottom: Math.max(
          ...sorted.map((item) => textBottomPt(item, SHEET_HEIGHT)),
        ),
      };
    })
    .sort((left, right) => left.top - right.top);
}

function zoomRecorder(): { zooms: number[]; tiles: TileSource } {
  const zooms: number[] = [];
  return {
    zooms,
    tiles: {
      tile: async (zoom: number) => {
        zooms.push(zoom);
        return sharp({
          create: {
            width: 256,
            height: 256,
            channels: 3,
            background: "#dddddd",
          },
        })
          .png()
          .toBuffer();
      },
    },
  };
}

/** 乗換1回の経路。乗換の停留所は`一番町交差点`、待ちは15分。 */
function transferRequest(): GeneratePdfRequest {
  return {
    ...base,
    type: "transfer",
    transfers: 1,
    routes: [
      {
        ...base.routes[0],
        departureTime: "09:41:00",
        arrivalTime: "09:41:00",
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
              departureTime: "09:56:00",
              arrivalTime: "10:12:00",
            },
          },
        ],
      },
    ],
  };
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
    const reference = /\/Title\s+(\d+)\s+0\s+R/.exec(raw);
    const objectBody = reference === null
      ? raw
      : raw.slice(
          raw.indexOf(`${reference[1]} 0 obj`),
          raw.indexOf("endobj", raw.indexOf(`${reference[1]} 0 obj`)),
        );
    const literal = /\(([^)]*)\)/.exec(objectBody);
    const hex = /<([0-9A-Fa-f]+)>/.exec(objectBody);

    const decode = (bytes: number[]): string => {
      const codeUnits: number[] = [];
      const start = bytes[0] === 0xfe && bytes[1] === 0xff ? 2 : 0;
      const wide = start === 2;
      if (wide) {
        for (let index = start; index + 1 < bytes.length; index += 2) {
          codeUnits.push((bytes[index] << 8) | bytes[index + 1]);
        }
      } else {
        codeUnits.push(...bytes);
      }
      return String.fromCharCode(...codeUnits);
    };

    let title: string | null = null;
    if (literal !== null) {
      title = decode(
        Array.from(literal[1], (character) => character.charCodeAt(0) & 0xff),
      );
    } else if (hex !== null) {
      const bytes: number[] = [];
      for (let index = 0; index + 2 <= hex[1].length; index += 2) {
        bytes.push(Number.parseInt(hex[1].slice(index, index + 2), 16));
      }
      title = decode(bytes);
    }

    expect(title).not.toBeNull();
    // 地点名が渡されないときは座標を地点表記にする。両端が題名に入ることを見る。
    expect(title).toContain("35.690100");
    expect(title).toContain("139.749900");
    expect(title).toContain("35.699900");
    expect(title).toContain("139.760100");
    expect(title).toMatch(/→/);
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
    expect(text).toContain("8時45分");
    expect(text).toContain("9時12分");
    expect(text).toContain("区役所");
  });

  it("地点の行に役割の語と地点表記と住所を1行に組む", async () => {
    const pdf = await render({
      ...base,
      originPlace: {
        label: "千代田区営東松下町住宅",
        address: "千代田区神田岩本町2番",
      },
      destinationPlace: {
        label: "千代田区障害者よろず相談 Light",
        address: "千代田区神田錦町3丁目1",
      },
    });
    const lines = bodyLines(pdf);
    const origin = lines.find((item) => item.text.startsWith("出発地"));
    const destination = lines.find((item) => item.text.startsWith("目的地"));

    expect(origin?.text).toContain("千代田区営東松下町住宅");
    expect(origin?.text).toContain("千代田区神田岩本町2番");
    expect(destination?.text).toContain("千代田区障害者よろず相談");
    expect(destination?.text).toContain("千代田区神田錦町3丁目1");
    expect(lines.some((item) => item.text === "千代田区神田岩本町2番")).toBe(false);
    expect(lines.some((item) => item.text === "千代田区神田錦町3丁目1")).toBe(false);
  });

  it("地点索引から得た地点名にはルビを付けない", async () => {
    const pdf = await render({
      ...base,
      originPlace: { label: "千代田区役所", labelFromLocationIndex: true },
    });
    const readings = extractText(pdf)
      .filter((item) => isRuby(item))
      .map((item) => item.text)
      .join("");

    expect(readings).toContain("しゅっぱつち");
    expect(readings).not.toContain("ちよだ");
    expect(sheetText(pdf)).not.toContain("\uE000");
    expect(sheetText(pdf)).not.toContain("\uE001");
  });

  it("地点の行の住所にはルビを付けない", async () => {
    const pdf = await render({
      ...base,
      originPlace: {
        label: "千代田区役所",
        address: "千代田区神田錦町三丁目10番",
      },
    });
    const readings = rubyText(pdf, SHEET_BODY_SIZE);

    expect(readings).toContain("ちよだく");
    expect(readings).not.toContain("にしきちょう");
    expect(readings).not.toContain("ちょうめ");
  });

  it("辞書の語を含む地点名にはルビを付ける", async () => {
    const pdf = await render({
      ...base,
      originPlace: { label: "千代田区役所" },
    });

    expect(rubyText(pdf, SHEET_BODY_SIZE)).toContain("ちよだ");
  });

  it("住所のない地点表記に余分な空白を残さない", async () => {
    const pdf = await render({
      ...base,
      originPlace: { label: "一番町1-2" },
    });
    const origin = bodyLines(pdf).find((item) => item.text.startsWith("出発地"));

    expect(origin?.text).toBe("出発地 一番町1-2");
  });

  it("時刻をWebと同じ表記で組み、コロンの表記を置かない", async () => {
    const pdf = await render(base);
    const text = sheetText(pdf);

    expect(text).toContain("8時45分");
    expect(text).toContain("9時12分");
    expect(text).not.toContain("8:45");
    expect(text).not.toContain("9:12");
  });

  it("階段と坂の警告を、語と説明文の行で示す", async () => {
    const pdf = await render({
      ...base,
      originWalkMeters: 320,
      originWalkHasSteps: true,
      destinationWalkMeters: 240,
      destinationWalkHasSteepSlope: true,
    });
    const text = sheetText(pdf);

    expect(text).toContain("320m");
    expect(text).toContain("階段");
    expect(text).toContain("この道には1つ以上の階段があります。");
    expect(text).toContain("240m");
    expect(text).toContain("坂道");
    expect(text).toContain("この道には勾配8%を超える坂があります。");
  });

  it("警告の語を枠で囲み、説明文を同じ行の右へ続ける", async () => {
    const pdf = await render({
      ...base,
      originWalkMeters: 320,
      originWalkHasSteps: true,
    });
    const line = bodyLines(pdf).find((item) =>
      item.text.includes("この道には1つ以上の階段があります。"),
    );
    const badge = extractText(pdf).find(
      (item) => item.page === 1 && item.text === "階段",
    );
    const boxes = contentRects(pdf).filter(
      (item) => item.page === 1 && item.lineWidth === 0.5,
    );

    expect(line).toBeDefined();
    expect(line?.text).toContain("階段");
    expect(badge).toBeDefined();
    expect(boxes).toHaveLength(1);
    expect(boxes[0].x).toBeLessThanOrEqual(badge?.x ?? 0);
    expect(boxes[0].x + boxes[0].width).toBeGreaterThan(badge?.x ?? 0);
    expect(boxes[0].top).toBeLessThanOrEqual(textTopPt(badge!, SHEET_HEIGHT));
    expect(boxes[0].top + boxes[0].height).toBeGreaterThanOrEqual(
      textBottomPt(badge!, SHEET_HEIGHT),
    );
  });

  it("500mを超える徒歩区間に、バス停から遠いの警告を枠付きで示す", async () => {
    const pdf = await render({
      ...base,
      destinationWalkMeters: 535,
    });
    const line = bodyLines(pdf).find((item) => item.text.includes("バス停から遠い"));
    const boxes = contentRects(pdf);

    expect(line?.text).toBe("バス停から遠い535m");
    expect(boxes).toHaveLength(1);
  });

  it("500mちょうどでは遠いの警告を出さず、501mでは出す", async () => {
    const atLimit = await render({ ...base, destinationWalkMeters: 500 });
    const overLimit = await render({ ...base, destinationWalkMeters: 501 });

    expect(sheetText(atLimit)).toContain("500m");
    expect(sheetText(atLimit)).not.toContain("遠い");
    expect(sheetText(overLimit)).toContain("遠い");
  });

  it("徒歩距離がなくても階段の警告は出す", async () => {
    const pdf = await render({
      ...base,
      originWalkHasSteps: true,
    });
    const text = sheetText(pdf);

    const line = bodyLines(pdf).find((item) =>
      item.text.includes("この道には1つ以上の階段があります。"),
    );

    expect(line?.text).toContain("階段");
    expect(text).not.toContain("遠い");
  });

  it("警告の語に読みを添える", async () => {
    const pdf = await render({
      ...base,
      destinationWalkMeters: 600,
      destinationWalkHasSteps: true,
      destinationWalkHasSteepSlope: true,
    });
    const ruby = rubyText(pdf);

    expect(ruby).toContain("とお");
    expect(ruby).toContain("かいだん");
    expect(ruby).toContain("さかみち");

    const page = extractText(pdf).filter((item) => item.page === 1);
    const far = page.filter((item) => item.text === "遠");
    const okurigana = page.filter((item) => item.text === "い");
    const reading = page.filter((item) => item.text === "とお");
    const stop = page.filter((item) => item.text === "停");

    expect(far).toHaveLength(1);
    expect(okurigana).toHaveLength(1);
    expect(reading).toHaveLength(1);
    expect(stop).toHaveLength(1);
    expect(reading[0].y).toBeGreaterThan(far[0].y);
    expect(reading[0].x).toBeLessThan(okurigana[0].x);
  });

  it("地点行の時刻を徒歩時間だけ加減する", async () => {
    const pdf = await render({
      ...base,
      originStop: { ...base.originStop, walkingTimeMinutes: 5 },
      destinationStop: { ...base.destinationStop, walkingTimeMinutes: 5 },
    });
    const text = sheetText(pdf);

    expect(text).toContain("8時40分");
    expect(text).toContain("9時17分");
  });

  it("徒歩時間が分からなければ乗降の時刻をそのまま組む", async () => {
    const pdf = await render(base);
    const text = sheetText(pdf);

    expect(text).toContain("8時45分");
    expect(text).toContain("9時12分");
    expect(text).not.toContain("8時40分");
  });

  it("出発地、乗車、降車、目的地の順に縦へ並べる", async () => {
    const pdf = await render({
      ...base,
      originPlace: { label: "一番町1-2" },
      destinationPlace: { label: "千代田区役所" },
    });
    const text = sheetText(pdf);
    const order = ["出発地", "乗車", "降車", "目的地"].map((role) =>
      text.indexOf(role),
    );

    expect(order.every((index) => index >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((left, right) => left - right));
  });

  it("すべての行の時刻を同じ横位置から組む", async () => {
    const pdf = await render({
      ...base,
      originStop: { ...base.originStop, walkingTimeMinutes: 5 },
      destinationStop: { ...base.destinationStop, walkingTimeMinutes: 5 },
    });
    const times = extractText(pdf).filter((item) =>
      /^\d{1,2}時\d{1,2}分$/.test(item.text),
    );

    expect(times.length).toBeGreaterThanOrEqual(4);
    const xs = new Set(times.map((item) => item.x));
    expect(xs.size).toBe(1);
  });

  it("要約の行に日付、時刻、所要時間、乗換の回数を組む", async () => {
    const pdf = await render({
      ...base,
      routes: [
        {
          ...base.routes[0],
          departureTime: "09:49:00",
          arrivalTime: "10:12:00",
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
                departureTime: "09:56:00",
                arrivalTime: "10:12:00",
              },
            },
          ],
        },
      ],
      type: "transfer",
      transfers: 1,
    });
    const text = sheetText(pdf);

    expect(text).toContain("2026年12月1日（火）");
    expect(text).toContain("所要23分");
    expect(text).toContain("乗換1回");
    expect(text).not.toContain("9時49分 → 10時12分");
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

    const page = extractText(pdf).filter((item) => item.page === 1);
    const readings = page.filter((item) => item.text === "の" || item.text === "か");

    expect(readings.map((item) => item.text)).toEqual(["の", "か"]);
  });

  it("乗換の停留所名を降車と乗車の行に1度ずつ組み、待ち時間を分で示す", async () => {
    const pdf = await render(transferRequest());
    const lines = bodyLines(pdf);
    const alighting = lines.find((item) => item.text.startsWith("降車"));
    const boarding = lines.find(
      (item) => item.text.startsWith("乗車") && item.text.includes("一番町交差点"),
    );
    const text = sheetText(pdf);

    expect(alighting?.text).toBe("降車 一番町交差点");
    expect(boarding?.text).toBe("乗車 一番町交差点");
    expect(text.split("一番町交差点").length - 1).toBe(2);
    expect(text).toContain("待ち15分");
  });

  it("乗換の乗車の行に停留所名を組み、路線名を独立した行に置く", async () => {
    const pdf = await render(transferRequest());
    const lines = bodyLines(pdf);
    const boardingIndex = lines.findIndex(
      (item) => item.text === "乗車 一番町交差点",
    );
    const routeLine = lines.find((item) => item.text === "富士見ルート");

    expect(boardingIndex).toBeGreaterThanOrEqual(0);
    expect(routeLine).toBeDefined();
    expect(boardingIndex + 1).toBe(lines.indexOf(routeLine!));
    expect(lines[boardingIndex].text).not.toContain("富士見ルート");
  });

  it("地点表記がなくても役割の語を地名の代わりに置かない", async () => {
    const pdf = await render(base);
    const text = sheetText(pdf);

    expect(text).not.toContain("目的地 目的地");
    expect(text).not.toContain("出発地 出発地");
    expect(text).toContain("緯度: 35.690100, 経度: 139.749900");
    expect(text).toContain("緯度: 35.699900, 経度: 139.760100");
  });

  it("停留所のメモを、行程の下の独立した欄に組む", async () => {
    const pdf = await render({
      ...base,
      memoData: {
        麹町出張所: {
          id: "memo",
          content: "メモの本文です。",
          busStopTag: "麹町出張所",
          evaluationStats: { positiveCount: 0, negativeCount: 0, score: 0 },
        },
      },
    });
    const lines = bodyLines(pdf);
    const heading = lines.find((item) => item.text === "コミュニティによるアドバイス");
    const stop = lines.find((item) => item.text === "麹町出張所");
    const body = lines.find((item) => item.text === "メモの本文です。");

    expect(heading).toBeDefined();
    expect(stop).toBeDefined();
    expect(body).toBeDefined();
    expect([heading!.y, stop!.y, body!.y]).toEqual(
      [...[heading!.y, stop!.y, body!.y]].sort((left, right) => right - left),
    );
    const timeline = lines.find((item) => item.text === "行程");
    expect(heading!.y).toBeLessThan(timeline!.y);
  });

  it("メモを行程の行の中に置かない", async () => {
    const pdf = await render({
      ...base,
      memoData: {
        麹町出張所: {
          id: "memo",
          content: "メモの本文です。",
          busStopTag: "麹町出張所",
          evaluationStats: { positiveCount: 0, negativeCount: 0, score: 0 },
        },
      },
    });
    const lines = bodyLines(pdf);
    const boarding = lines.find((item) => item.text.includes("乗車 麹町出張所"));

    expect(boarding?.text).not.toContain("メモの本文です。");
  });

  it("メモの本文が余白に収まるときは、折り返して全文を載せる", async () => {
    const content =
      "この停留所は入口が狭く、車いすの方は介助が必要です。朝は混み合いますので余裕を持ってお越しください。";
    const pdf = await render({
      ...base,
      memoData: {
        麹町出張所: {
          id: "memo",
          content,
          busStopTag: "麹町出張所",
          evaluationStats: { positiveCount: 0, negativeCount: 0, score: 0 },
        },
      },
    });
    const rows = bodyLines(pdf);
    const heading = rows.find(
      (item) => item.text === "コミュニティによるアドバイス",
    );
    const contentLines = rows.filter(
      (item) =>
        heading !== undefined &&
        item.y < heading.y &&
        content.includes(item.text),
    );
    const text = sheetText(pdf);

    expect(heading).toBeDefined();
    expect(contentLines.length).toBeGreaterThan(1);
    expect(text).toContain(content);
    expect(text).not.toContain("…");
  });

  it("複数の停留所に長いメモがあるとき、各停留所の本文を1行ずつ載せ、余りを乗降順に配る", async () => {
    const originContent = `出発側の助言です。${"あ".repeat(360)}`;
    const destinationContent = `到着側の助言です。${"い".repeat(360)}`;
    const pdf = await render({
      ...base,
      memoData: {
        麹町出張所: {
          id: "memo-origin",
          content: originContent,
          busStopTag: "麹町出張所",
          evaluationStats: { positiveCount: 0, negativeCount: 0, score: 0 },
        },
        区役所: {
          id: "memo-destination",
          content: destinationContent,
          busStopTag: "区役所",
          evaluationStats: { positiveCount: 0, negativeCount: 0, score: 0 },
        },
      },
    });
    const rows = bodyLines(pdf);
    const heading = rows.find(
      (item) => item.text === "コミュニティによるアドバイス",
    );
    const below = rows.filter(
      (item) => heading !== undefined && item.y < heading.y,
    );
    const originLines = below.filter((item) => item.text.includes("あ"));
    const destinationLines = below.filter((item) => item.text.includes("い"));

    expect(below.some((item) => item.text === "麹町出張所")).toBe(true);
    expect(below.some((item) => item.text === "区役所")).toBe(true);
    expect(originLines.length).toBeGreaterThanOrEqual(1);
    expect(destinationLines.length).toBeGreaterThanOrEqual(1);
    expect(originLines.length).toBeGreaterThan(destinationLines.length);
    expect(destinationLines.at(-1)?.text.endsWith("…")).toBe(true);
  });

  it("余白に収まらないメモは、最後に描いた行で省略記号を付ける", async () => {
    const pdf = await render({
      ...base,
      memoData: {
        麹町出張所: {
          id: "memo",
          content: "あ".repeat(1000),
          busStopTag: "麹町出張所",
          evaluationStats: { positiveCount: 0, negativeCount: 0, score: 0 },
        },
      },
    });
    const rows = bodyLines(pdf);
    const heading = rows.find(
      (item) => item.text === "コミュニティによるアドバイス",
    );
    const contentLines = rows.filter(
      (item) =>
        heading !== undefined && item.y < heading.y && item.text.includes("あ"),
    );
    const items = extractText(pdf).filter(
      (item) => item.page === 1 && !isRuby(item),
    );
    const lowest = items.reduce((left, right) => (left.y < right.y ? left : right));
    const limit = SHEET_HEIGHT - SHEET_MARGIN;

    expect(contentLines.length).toBeGreaterThan(5);
    expect(lowest.text.endsWith("…")).toBe(true);
    expect(textBottomPt(lowest, SHEET_HEIGHT)).toBeLessThanOrEqual(limit);
  });

  it("組版に使う文字をすべて12pt以上で組む", async () => {
    const pdf = await render(base);
    const sizes = extractText(pdf)
      .filter((item) => item.text.trim().length > 0)
      .filter((item) => !isRuby(item))
      .map((item) => item.fontSize);

    expect(sizes.length).toBeGreaterThan(0);
    for (const size of sizes) {
      expect(size).toBeGreaterThanOrEqual(12);
    }
  });

  it("バスの区間だけを太く濃い線で結ぶ", async () => {
    const pdf = await render(base);
    const vertical = contentLines(pdf)
      .filter((line) => line.page === 1 && line.x === line.x2);

    expect(vertical.length).toBeGreaterThan(0);
    const ride = vertical.filter((line) => line.width > 1);
    const walk = vertical.filter((line) => line.width === 1);

    expect(ride.length).toBe(1);
    expect(walk.length).toBe(vertical.length - 1);
    expect(ride[0].stroke).toBe("0.06666666666666667 0.06666666666666667 0.06666666666666667 SCN");
    expect(walk[0].stroke).toBe("0.6 0.6 0.6 SCN");
  });

  it("読みと本文の間に隙間を空ける", async () => {
    const pdf = await render(base);
    const page = extractText(pdf).filter((item) => item.page === 1);
    const ruby = page.filter((item) => isRuby(item));
    const body = page.filter(
      (item) => !isRuby(item) && item.text.trim().length > 0,
    );

    expect(ruby.length).toBeGreaterThan(0);
    for (const reading of ruby) {
      const below = body.filter(
        (item) =>
          Math.abs(item.x - reading.x) < SHEET_BODY_SIZE &&
          textTopPt(item, SHEET_HEIGHT) > textTopPt(reading, SHEET_HEIGHT),
      );
      expect(below.length).toBeGreaterThan(0);
      for (const line of below) {
        const gap =
          textTopPt(line, SHEET_HEIGHT) - textBottomPt(reading, SHEET_HEIGHT);
        expect(gap).toBeGreaterThan(0);
      }
    }
  });

  it("白い図形のあとに置く文字も黒で組む", async () => {
    const pdf = await render(base);
    const fills = new Set(
      extractText(pdf)
        .filter((item) => item.text.trim().length > 0)
        .map((item) => item.fill),
    );

    expect([...fills]).toEqual(["0 0 0 scn"]);
  });

  it("固定の文言に読みを添える", async () => {
    const pdf = await render(base);

    expect(rubyText(pdf)).toContain("しゅっぱつち");
    expect(rubyText(pdf)).toContain("もくてきち");
    expect(sheetText(pdf)).toContain("出発地");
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

  it("1ページ目の文字を余白の内側に収める", async () => {
    const pdf = await render(base);
    const limit = SHEET_HEIGHT - SHEET_MARGIN;
    const over = extractText(pdf)
      .filter((item) => item.page === 1)
      .filter((item) => textBottomPt(item, SHEET_HEIGHT) > limit);

    expect(over.map((item) => item.text)).toEqual([]);
  });

  it("ルビを重ねず、文字を左右の余白の内側に収める", async () => {
    const pdf = await render({
      ...base,
      originPlace: {
        label: "千代田区営東松下町住宅",
        address: "千代田区神田岩本町2番",
      },
      destinationPlace: {
        label: "千代田区障害者よろず相談 Light",
        address: "千代田区神田錦町3丁目1",
      },
    });
    const items = extractText(pdf).filter(
      (item) => item.page === 1 && item.text.trim().length > 0,
    );
    const right = SHEET_WIDTH - SHEET_MARGIN;

    for (const item of items) {
      expect(item.x).toBeGreaterThanOrEqual(SHEET_MARGIN - 0.5);
      expect(item.x + itemWidth(item)).toBeLessThanOrEqual(right + 0.5);
    }

    const rows = new Map<number, typeof items>();
    for (const item of items.filter(
      (candidate) => candidate.fontSize < SHEET_BODY_SIZE,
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

  it("2ページ目の帰属表示を余白の内側に収める", async () => {
    const pdf = await render(base);
    const limit = SHEET_HEIGHT - SHEET_MARGIN;
    const over = extractText(pdf)
      .filter((item) => item.page === 2)
      .filter((item) => textBottomPt(item, SHEET_HEIGHT) > limit);

    expect(over.map((item) => item.text)).toEqual([]);
  });

  it("最長の組み合わせでも文字を余白の内側に収める", async () => {
    const pdf = await render({
      ...base,
      originStop: {
        ...base.originStop,
        stopName: "千代田区営東松下町住宅前 バス停（のりば2）",
        walkingTimeMinutes: 9,
      },
      destinationStop: {
        ...base.destinationStop,
        stopName: "一番町交差点（千代田区立麹町小学校前）",
        walkingTimeMinutes: 7,
      },
      originPlace: {
        label: "千代田区営東松下町住宅",
        address: "千代田区神田東松下町31",
      },
      destinationPlace: {
        label: "千代田区障害者よろず相談 Light",
        address: "千代田区神田錦町3丁目1",
      },
      originWalkMeters: 720,
      originWalkHasSteps: true,
      originWalkHasSteepSlope: true,
      destinationWalkMeters: 640,
      destinationWalkHasSteps: true,
      destinationWalkHasSteepSlope: true,
      type: "transfer",
      transfers: 1,
      routes: [
        {
          ...base.routes[0],
          routeName: "麹町ルート（区役所方面 循環）",
          transfers: [
            {
              transferStop: {
                stopId: "STP_000001_004",
                stopName: "一番町交差点（千代田区立麹町小学校前）",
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
      memoData: {
        "千代田区営東松下町住宅前 バス停（のりば2）": {
          id: "memo-1",
          content:
            "メモの本文をここへ載せます。紙面の幅に収まらない長さの見本として、この文を組みます。",
          busStopTag: "千代田区営東松下町住宅前 バス停（のりば2）",
          evaluationStats: { positiveCount: 0, negativeCount: 0, score: 0 },
        },
        "一番町交差点（千代田区立麹町小学校前）": {
          id: "memo-2",
          content: "乗換の停留所のメモの本文です。",
          busStopTag: "一番町交差点（千代田区立麹町小学校前）",
          evaluationStats: { positiveCount: 0, negativeCount: 0, score: 0 },
        },
      },
    });
    const limit = SHEET_HEIGHT - SHEET_MARGIN;
    const over = extractText(pdf)
      .filter((item) => item.page === 1)
      .filter((item) => textBottomPt(item, SHEET_HEIGHT) > limit);

    expect(over.map((item) => item.text)).toEqual([]);
    const sizes = new Set(
      extractText(pdf)
        .filter((item) => !isRuby(item))
        .map((item) => item.fontSize),
    );
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(SHEET_BODY_SIZE);
    const text = sheetText(pdf);
    expect(text).toContain("遠い");
    expect(text).toContain("階段");
    expect(text).toContain("この道には1つ以上の階段があります。");
    expect(text).toContain("坂道");
    expect(text).toContain("この道には勾配8%を超える坂があります。");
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
    expect(sheetText(pdf)).not.toContain("乗換");
    expect(sheetText(pdf)).not.toContain("所要");
    expect(altTexts(pdf)).toEqual([]);
  });
});

describeIfFonts("2ページ目の地図", () => {
  it("表示ズームが18.515になる徒歩区間の地図も組める", async () => {
    // 科学技術館の降車停留所から目的地までの徒歩区間。タイル配信元は
    // 小数のズームを受け付けない。
    const walkPath: Array<[number, number]> = [
      [139.753191, 35.693989],
      [139.753141, 35.69401],
      [139.753009, 35.693869],
      [139.753053, 35.692057],
      [139.752338, 35.691671],
      [139.752604, 35.691366],
      [139.752666, 35.6913],
      [139.753241, 35.694049],
    ];
    const pdf = await render({
      ...base,
      destinationStop: {
        ...base.destinationStop,
        stopName: "千代田区役所",
        stop_lat: 35.694049,
        stop_lon: 139.753241,
      },
      destLat: 35.6915625,
      destLng: 139.7530799,
      walkPaths: { stopToDestination: walkPath },
    });

    expect(pageCount(pdf)).toBe(2);
    expect(imageSizes(pdf)).toHaveLength(2);
  });

  it("上下2枚の地図の見出しに、役割の語ではなく番号と地名を組む", async () => {
    const pdf = await render({
      ...base,
      originPlace: { label: "一番町1-2" },
      destinationPlace: { label: "千代田区役所" },
    });
    const page = extractText(pdf).filter((item) => item.page === 2);
    const text = page
      .filter((item) => !isRuby(item))
      .map((item) => item.text)
      .join("");
    const alts = altTexts(pdf);

    expect(text).toContain("一番町1-2 から 麹町出張所");
    expect(text).toContain("区役所 から 千代田区役所");
    for (const word of ["出発地", "乗車停留所", "降車停留所", "目的地"]) {
      expect(text).not.toContain(word);
    }
    expect(alts[0]).toContain("出発地");
    expect(alts[0]).toContain("乗車停留所");
    expect(alts[1]).toContain("降車停留所");
    expect(alts[1]).toContain("目的地");
  });

  it("地図の読み上げ名に、地点の名前と行く順番の番号を入れる", async () => {
    const pdf = await render({
      ...base,
      originPlace: { label: "一番町1-2" },
      destinationPlace: { label: "千代田区役所" },
    });
    const alts = altTexts(pdf);

    expect(alts[0]).toContain("番号1");
    expect(alts[0]).toContain("番号2");
    expect(alts[0]).toContain("一番町1-2");
    expect(alts[0]).toContain("麹町出張所");
    expect(alts[1]).toContain("番号3");
    expect(alts[1]).toContain("番号4");
    expect(alts[1]).toContain("区役所");
    expect(alts[1]).toContain("千代田区役所");
  });

  it("乗換のある経路でも、描く地点だけで1から4まで数える", async () => {
    const pdf = await render({
      ...transferRequest(),
      originPlace: { label: "一番町1-2" },
      destinationPlace: { label: "千代田区役所" },
    });
    const alts = altTexts(pdf);

    expect(alts).toHaveLength(2);
    expect(alts[0]).toContain("番号1");
    expect(alts[0]).toContain("番号2");
    expect(alts[1]).toContain("番号3");
    expect(alts[1]).toContain("番号4");
    for (const alt of alts) {
      expect(alt).not.toContain("乗換");
    }
  });

  it("乗車側の座標がないときも、描く区間の2点を1と2にする", async () => {
    const pdf = await render({
      ...base,
      originLat: undefined,
      originLng: undefined,
      destinationPlace: { label: "千代田区役所" },
    });
    const alts = altTexts(pdf);

    expect(alts).toHaveLength(1);
    expect(alts[0]).toContain("番号1");
    expect(alts[0]).toContain("番号2");
    expect(alts[0]).toContain("区役所");
    expect(alts[0]).not.toContain("番号3");
  });

  it("片方の徒歩区間だけを描くときは、描く地点だけで1から数える", async () => {
    const pdf = await render({
      ...base,
      destLat: undefined,
      destLng: undefined,
      originPlace: { label: "一番町1-2" },
    });
    const alts = altTexts(pdf);

    expect(alts).toHaveLength(1);
    expect(alts[0]).toContain("番号1");
    expect(alts[0]).toContain("番号2");
    expect(alts[0]).not.toContain("番号3");
  });

  it("番号は見出しの文字列に混ぜず、図形として地図の上に置く", async () => {
    const pdf = await render({
      ...base,
      originPlace: { label: "一番町" },
      destinationPlace: { label: "区役所前" },
    });
    const heading = extractText(pdf).filter(
      (item) =>
        item.page === 2 &&
        !"© OpenStreetMap contributors · ODbL-1.0".includes(item.text),
    );
    const text = heading.map((item) => item.text).join("");

    expect(text).not.toMatch(/[\d]/u);
    expect(imageSizes(pdf)).toHaveLength(2);
  });

  it("2枚の地図があってもOpenStreetMapとODbL-1.0の出典を1回だけ組む", async () => {
    const pdf = await render(base);
    const text = sheetText(pdf);

    expect(text).toContain("© OpenStreetMap contributors");
    expect(text).toContain("ODbL-1.0");
    expect(
      text.split("© OpenStreetMap contributors · ODbL-1.0").length - 1,
    ).toBe(1);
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

  it("トイレの名前を描いても地図の画像を1チャンネルの階調で埋め込む", async () => {
    const pdf = await render(base, {
      resolveToilets: async (point) =>
        point.lat === base.originLat
          ? [
              toiletCandidate(
                1,
                point.lat,
                point.lng ?? 0,
                "yes",
                "公衆トイレA",
              ),
            ]
          : [],
    });
    const raw = pdf.toString("latin1");

    expect(raw).toContain("/ColorSpace /DeviceGray");
    expect(raw).not.toContain("/DeviceRGB");
    expect(raw).not.toContain("/DeviceCMYK");
  });
});

describeIfFonts("地図の縦横比と版面", () => {
  it("埋め込む地図の寸法を、紙面の枠の縦横比に合わせる", async () => {
    const pdf = await render(base);
    const sizes = imageSizes(pdf);
    const placements = imagePlacements(pdf);

    expect(sizes.length).toBe(2);
    expect(placements.length).toBe(2);
    for (const [index, size] of sizes.entries()) {
      const placement = placements[index];
      expect(size.height / size.width).toBeCloseTo(
        placement.height / placement.width,
        2,
      );
    }
  });

  it("地図の横の解像度を1536画素に保つ", async () => {
    const pdf = await render(base);

    for (const size of imageSizes(pdf)) {
      expect(size.width).toBe(1536);
    }
  });

  it("2枚の地図を同じ高さに揃える", async () => {
    const pdf = await render({
      ...base,
      originPlace: { label: "千代田区営東松下町住宅" },
      destinationPlace: { label: "千代田区障害者よろず相談 Light" },
    });
    const [first, second] = imagePlacements(pdf);

    expect(first.height).toBeCloseTo(second.height, 6);
    expect(second.y).toBeGreaterThan(first.y);
  });

  it("2枚目の地図を1ページ目の版面の内側へ収める", async () => {
    const pdf = await render({
      ...base,
      destinationPlace: {
        label: "千代田区障害者よろず相談 Light",
        address: "千代田区神田錦町3丁目1",
      },
    });
    const placements = imagePlacements(pdf);
    const last = placements[placements.length - 1];

    expect(last.y).toBeLessThan(SHEET_HEIGHT - SHEET_MARGIN);
  });
});

describeIfFonts("読み上げの構造", () => {
  it("1ページ目の題名を最上位の見出しにし、区切りを下位の見出しにする", async () => {
    const pdf = await render(base);

    expect(structureCount(pdf, "H1")).toBe(1);
    expect(structureCount(pdf, "H2")).toBeGreaterThanOrEqual(1);
  });

  it("段落のすべてを見出しとして扱わない", async () => {
    const pdf = await render(base, {
      resolveToilets: async (point) =>
        point.lat === base.originLat
          ? [toiletCandidate(1, point.lat, point.lng, "yes")]
          : [],
    });

    expect(structureCount(pdf, "P")).toBeGreaterThan(structureCount(pdf, "H2"));
  });
});

describeIfFonts("本文の文字の大きさ", () => {
  it("本文と時刻を14ptで組む", async () => {
    const pdf = await render(base);
    const sizes = extractText(pdf)
      .filter((item) => item.page === 1)
      .filter((item) => item.text.trim().length > 0)
      .filter((item) => !isRuby(item))
      .map((item) => item.fontSize);

    expect(sizes.length).toBeGreaterThan(0);
    expect(Math.min(...sizes)).toBe(14);
  });

  it("見出しを本文より大きく組む", async () => {
    const pdf = await render(base);
    const title = extractText(pdf).find((item) =>
      item.text.includes("→"),
    );

    expect(title?.fontSize).toBeGreaterThan(14);
  });
});

describeIfFonts("印刷地図のトイレ", () => {
  const origin = { lat: 35.6901, lng: 139.7499 };
  const originStop = { lat: 35.6941, lng: 139.7532 };
  const destinationStop = { lat: 35.6925, lng: 139.7559 };
  const destination = { lat: 35.6999, lng: 139.7601 };

  it("上の地図は出発地と乗車停留所、下の地図は降車停留所と目的地のトイレを選ぶ", async () => {
    const calls: string[] = [];
    const pdf = await render(base, {
      resolveToilets: async (point) => {
        calls.push(`${point.lat},${point.lng}`);
        if (point.lat === origin.lat) {
          return [toiletCandidate(1, origin.lat, origin.lng, "yes")];
        }
        if (point.lat === originStop.lat) {
          return [toiletCandidate(2, originStop.lat, originStop.lng, "no")];
        }
        if (point.lat === destinationStop.lat) {
          return [
            toiletCandidate(3, destinationStop.lat, destinationStop.lng, "limited"),
          ];
        }
        if (point.lat === destination.lat) {
          return [toiletCandidate(4, destination.lat, destination.lng, null)];
        }
        return [];
      },
    });
    const alts = altTexts(pdf);

    expect(calls).toHaveLength(4);
    expect(new Set(calls)).toEqual(
      new Set([
        `${origin.lat},${origin.lng}`,
        `${originStop.lat},${originStop.lng}`,
        `${destinationStop.lat},${destinationStop.lng}`,
        `${destination.lat},${destination.lng}`,
      ]),
    );
    expect(alts[0]).toContain("トイレが2件");
    expect(alts[0]).toContain("車いすで利用できるトイレが1件");
    expect(alts[1]).toContain("トイレが2件");
    expect(alts[1]).toContain("車いすで利用できるトイレが1件");
  });

  it("乗換の停留所でしか選ばれないトイレを描かない", async () => {
    const calls: string[] = [];
    const pdf = await render(transferRequest(), {
      resolveToilets: async (point) => {
        calls.push(`${point.lat},${point.lng}`);
        return point.lat === 35.692 && point.lng === 139.754
          ? [toiletCandidate(9, 35.692, 139.754, "yes")]
          : [];
      },
    });

    expect(calls).not.toContain("35.692,139.754");
    expect(sheetText(pdf)).not.toContain("トイレが");
    expect(altTexts(pdf).join("")).not.toContain("トイレ");
  });

  it("同じトイレを1件だけ描く", async () => {
    const same = toiletCandidate(1, 35.692, 139.751, "yes");
    const pdf = await render(base, {
      resolveToilets: async (point) =>
        point.lat === origin.lat || point.lat === originStop.lat ? [same] : [],
    });

    expect(altTexts(pdf)[0]).toContain("トイレが1件");
  });

  it("トイレの位置を表示範囲に含め、拡大率を下げる", async () => {
    const shortRoute: GeneratePdfRequest = {
      ...base,
      originLat: 35.69408,
      originLng: 139.75318,
      destLat: undefined,
      destLng: undefined,
    };
    const without = zoomRecorder();
    await render(shortRoute, { tiles: without.tiles });
    const withToilet = zoomRecorder();
    const farLat = originStop.lat + 0.0027;
    await render(shortRoute, {
      tiles: withToilet.tiles,
      resolveToilets: async (point) =>
        point.lat === originStop.lat || point.lat === 35.69408
          ? [toiletCandidate(1, farLat, originStop.lng, "yes")]
          : [],
    });

    expect(withToilet.zooms.length).toBeGreaterThan(without.zooms.length);
  });

  it("トイレの記号を描く紙面にだけ凡例を1回置く", async () => {
    const accessible = await render(base, {
      resolveToilets: async (point) =>
        point.lat === origin.lat
          ? [toiletCandidate(1, origin.lat, origin.lng, "yes")]
          : [],
    });
    const both = await render(base, {
      resolveToilets: async (point) => [
        toiletCandidate(1, point.lat, point.lng, "yes"),
      ],
    });
    const plain = await render(base, {
      resolveToilets: async (point) =>
        point.lat === origin.lat
          ? [toiletCandidate(1, origin.lat, origin.lng, "no")]
          : [],
    });
    const none = await render(base);

    expect(sheetText(accessible).split(TOILET_LEGEND_TEXT).length - 1).toBe(1);
    expect(sheetText(both).split(TOILET_LEGEND_TEXT).length - 1).toBe(1);
    expect(sheetText(plain).split(TOILET_LEGEND_TEXT).length - 1).toBe(1);
    expect(sheetText(none)).not.toContain(TOILET_LEGEND_TEXT);
  });

  it("2枚の地図の下に凡例と帰属を1回ずつ置き、地図の高さを揃える", async () => {
    const pdf = await render(base, {
      resolveToilets: async (point) =>
        point.lat === origin.lat
          ? [toiletCandidate(1, origin.lat, origin.lng, "yes")]
          : [],
    });
    const rows = textRows(pdf, 2);
    const headings = rows.filter((row) => row.text.includes("から"));
    const legends = rows.filter((row) => row.text.includes(TOILET_LEGEND_TEXT));
    const attributions = rows.filter((row) =>
      row.text.includes("OpenStreetMap"),
    );
    const placements = imagePlacements(pdf);

    expect(headings).toHaveLength(2);
    expect(legends).toHaveLength(1);
    expect(attributions).toHaveLength(1);
    expect(placements).toHaveLength(2);
    expect(placements[0].height).toBeCloseTo(placements[1].height, 6);
    const mapBottom = Math.max(...placements.map((placement) => placement.y));
    expect(legends[0].top).toBeGreaterThan(mapBottom);
    expect(attributions[0].top).toBeGreaterThan(legends[0].top);
    expect(attributions[0].bottom).toBeLessThanOrEqual(
      SHEET_HEIGHT - SHEET_MARGIN + 0.5,
    );
  });

  it("地図の読み上げ名に、描いたトイレと車いすで利用できるトイレの件数を入れる", async () => {
    const pdf = await render(base, {
      resolveToilets: async (point) =>
        point.lat === origin.lat
          ? [
              toiletCandidate(1, origin.lat, origin.lng, "limited"),
              toiletCandidate(2, 35.6902, 139.7500, "no"),
            ]
          : [],
    });

    expect(altTexts(pdf)[0]).toContain("トイレが2件");
    expect(altTexts(pdf)[0]).toContain("車いすで利用できるトイレが1件");
  });

  it("地図の読み上げ名にトイレの名前を入れる", async () => {
    const pdf = await render(base, {
      resolveToilets: async (point) =>
        point.lat === origin.lat
          ? [
              toiletCandidate(
                1,
                origin.lat,
                origin.lng,
                "yes",
                "公衆トイレA",
              ),
            ]
          : [],
    });

    expect(altTexts(pdf)[0]).toContain("公衆トイレA");
    expect(altTexts(pdf)[0]).toContain("トイレが1件");
  });

  it("名前のあるトイレは名前の分も表示範囲に含める", async () => {
    const shortRoute: GeneratePdfRequest = {
      ...base,
      originLat: 35.69408,
      originLng: 139.75318,
      destLat: undefined,
      destLng: undefined,
    };
    const farLat = originStop.lat - 0.0027;
    const name = "千代田区立スポーツセンター公衆トイレ";
    const pdf = await render(shortRoute, {
      resolveToilets: async (point) =>
        point.lat === originStop.lat || point.lat === 35.69408
          ? [toiletCandidate(1, farLat, originStop.lng, "yes", name)]
          : [],
    });
    const [image] = embeddedImages(pdf);
    expect(image).toBeDefined();
    const start: [number, number] = [139.75318, 35.69408];
    const end: [number, number] = [originStop.lng, originStop.lat];
    const toiletPosition: [number, number] = [originStop.lng, farLat];
    const toilets = [{ position: toiletPosition, name }];
    const viewport = mapViewport(
      [start, end, toiletPosition],
      { width: image!.width, height: image!.height },
      { extents: printedToiletLabelExtents(toilets, sheetFonts!.bold) },
    );
    const center = projectToViewport(viewport, toiletPosition);
    const layout = layoutPrintedToiletName(sheetFonts!.bold, name)!;
    const labelLeft = center[0] - layout.width / 2;
    const labelTop = center[1] + MARKER_DIAMETER / 2 + PRINTED_TOILET_NAME_GAP;
    const labelRight = center[0] + layout.width / 2;
    const labelBottom = labelTop + layout.height;

    expect(labelLeft).toBeGreaterThanOrEqual(0);
    expect(labelTop).toBeGreaterThanOrEqual(0);
    expect(labelRight).toBeLessThanOrEqual(image!.width);
    expect(labelBottom).toBeLessThanOrEqual(image!.height);
    let dark = 0;
    for (
      let y = Math.floor(labelTop);
      y < Math.ceil(labelBottom);
      y += 1
    ) {
      for (
        let x = Math.floor(labelLeft);
        x < Math.ceil(labelRight);
        x += 1
      ) {
        if (image!.data[y * image!.width + x] < 64) {
          dark += 1;
        }
      }
    }
    expect(dark).toBeGreaterThan(0);
  });

  it("トイレの名前に字形の無い文字があればPDFを返さない", async () => {
    await expect(
      render(base, {
        resolveToilets: async (point) =>
          point.lat === origin.lat
            ? [toiletCandidate(1, origin.lat, origin.lng, "yes", "🧻")]
            : [],
      }),
    ).rejects.toThrow(/組版に使う書体が字形を持ちません/);
  });

  it("トイレの解決が例外になってもPDFを返し、トイレと凡例を描かない", async () => {
    const plain = await render(base);
    const pdf = await render(base, {
      resolveToilets: async () => {
        throw new Error("徒歩ネットワークなし");
      },
    });

    expect(pageCount(pdf)).toBe(2);
    expect(sheetText(pdf)).not.toContain(TOILET_LEGEND_TEXT);
    expect(altTexts(pdf).join("")).not.toContain("トイレ");
    expect(sheetText(pdf)).toBe(sheetText(plain));
  });
});
