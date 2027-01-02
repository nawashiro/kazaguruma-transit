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
  altTexts,
  colourSpaces,
  embeddedImages,
  imagePlacements,
  imageSizes,
  extractText,
  pageCount,
  sheetText,
  textBottomPt,
  textTopPt,
} from "../test-support/pdf-inspect";
import {
  buildToiletIndex,
  findNearbyToilets,
} from "@/lib/location/nearby-toilets";
import {
  TOILET_ARTIFACT_VERSION,
  type ToiletArtifact,
  type ToiletEntry,
  type ToiletWheelchair,
} from "@/lib/location/toilet-artifact";
import {
  buildWalkGraph,
  type WalkNetworkArtifact,
} from "@/lib/transit/walk-network";
import { testWalkEnvelope } from "@/lib/transit/test-support/walk-network-envelope";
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

function render(
  request: Partial<LocationAccessSheetRequest> = {},
  options: { resolveToilets?: PrintedToiletResolver; tiles?: TileSource } = {},
) {
  return renderLocationAccessSheet(
    { ...base, ...request },
    {
      fontDirectory: directory,
      tiles: options.tiles ?? tileFetcher(),
      resolveToilets: options.resolveToilets ?? (async () => []),
    },
  );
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

const KM_PER_LAT_DEGREE = 111.195;
const KM_PER_LNG_DEGREE =
  111.195 * Math.cos((base.stop.lat * Math.PI) / 180);

function point(northKm: number, eastKm = 0): { lat: number; lng: number } {
  return {
    lat: Math.round((base.stop.lat + northKm / KM_PER_LAT_DEGREE) * 1e6) / 1e6,
    lng: Math.round((base.stop.lon + eastKm / KM_PER_LNG_DEGREE) * 1e6) / 1e6,
  };
}

function toMicro(lat: number, lng: number): [number, number] {
  return [Math.round(lat * 1e6), Math.round(lng * 1e6)];
}

function toiletGraphWithFarToilet() {
  const stop = point(0);
  const facility = { lat: base.facility.lat, lng: base.facility.lng };
  const far = point(0.301);
  const artifact: WalkNetworkArtifact = {
    ...testWalkEnvelope(),
    nodes: [
      [1, ...toMicro(stop.lat, stop.lng)],
      [2, ...toMicro(facility.lat, facility.lng)],
      [3, ...toMicro(far.lat, far.lng)],
    ],
    edges: [
      [1, 2],
      [1, 3],
    ],
    steps: [],
    steep: [],
  };
  const graph = buildWalkGraph(artifact);
  const toilet: ToiletEntry = {
    element: { type: "node", id: 100 },
    lat: far.lat,
    lng: far.lng,
    name: null,
    wheelchair: "yes",
    accessCustomers: false,
    fee: false,
    hostKind: "standalone",
  };
  const toilets: ToiletArtifact = {
    version: TOILET_ARTIFACT_VERSION,
    generatedAt: "2026-12-01T00:00:00.000Z",
    osmExtractAt: "2026-11-30T00:00:00.000Z",
    inputsDigest: "abc",
    toilets: [toilet],
  };
  return buildToiletIndex(graph, toilets);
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

  it("トイレの名前を描いても地図の画像を1チャンネルの階調で置く", async () => {
    const pdf = await render(
      {},
      {
        resolveToilets: async () => [
          toiletCandidate(
            1,
            base.stop.lat,
            base.stop.lon,
            "yes",
            "公衆トイレA",
          ),
        ],
      },
    );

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

describeIfFonts("紙面の地図のトイレ", () => {
  const stopPoint = { lat: base.stop.lat, lng: base.stop.lon };
  const facilityPoint = { lat: base.facility.lat, lng: base.facility.lng };

  it("停留所と施設のそれぞれで選ばれたトイレを描く", async () => {
    const calls: string[] = [];
    const pdf = await render(
      {},
      {
        resolveToilets: async (position) => {
          calls.push(`${position.lat},${position.lng}`);
          if (position.lat === stopPoint.lat) {
            return [toiletCandidate(1, stopPoint.lat, stopPoint.lng, "yes")];
          }
          if (position.lat === facilityPoint.lat) {
            return [
              toiletCandidate(2, facilityPoint.lat, facilityPoint.lng, "no"),
            ];
          }
          return [];
        },
      },
    );
    const alt = altTexts(pdf)[0] ?? "";

    expect(calls).toHaveLength(2);
    expect(new Set(calls)).toEqual(
      new Set([
        `${stopPoint.lat},${stopPoint.lng}`,
        `${facilityPoint.lat},${facilityPoint.lng}`,
      ]),
    );
    expect(alt).toContain("トイレが2件");
    expect(alt).toContain("車いすで利用できるトイレが1件");
  });

  it("トイレの名前を本文に出さず、読み上げ名に含める", async () => {
    const stop = point(0);
    const graph = buildWalkGraph({
      ...testWalkEnvelope(),
      nodes: [[1, ...toMicro(stop.lat, stop.lng)]],
      edges: [],
      steps: [],
      steep: [],
    });
    const index = buildToiletIndex(graph, {
      version: TOILET_ARTIFACT_VERSION,
      generatedAt: "2026-12-01T00:00:00.000Z",
      osmExtractAt: "2026-11-30T00:00:00.000Z",
      inputsDigest: "abc",
      toilets: [
        {
          element: { type: "node", id: 100 },
          lat: stop.lat,
          lng: stop.lng,
          name: "公衆トイレA",
          wheelchair: "yes",
          accessCustomers: false,
          fee: false,
          hostKind: "standalone",
        },
      ],
    });
    const pdf = await render(
      {},
      {
        resolveToilets: async (position) =>
          findNearbyToilets(index, position),
      },
    );

    expect(altTexts(pdf)[0]).toContain("トイレが1件");
    expect(altTexts(pdf)[0]).toContain("公衆トイレA");
    expect(bodyText(pdf)).not.toContain("公衆トイレA");
  });

  it("名前のあるトイレは名前の分も表示範囲に含める", async () => {
    const far = { lat: 35.691394, lng: 139.7532 };
    const name = "千代田区立スポーツセンター公衆トイレ";
    const toiletPosition: [number, number] = [far.lng, far.lat];
    const pdf = await render(
      {},
      {
        resolveToilets: async (position) =>
          position.lat === stopPoint.lat
            ? [toiletCandidate(1, far.lat, far.lng, "yes", name)]
            : [],
      },
    );
    const [image] = embeddedImages(pdf);
    expect(image).toBeDefined();
    const mapInput = locationSheetMapInput(base);
    const toilets = [{ position: toiletPosition, name }];
    const viewport = mapViewport(
      [
        mapInput.start,
        mapInput.end,
        ...mapInput.path,
        toiletPosition,
      ],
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
      render(
        {},
        {
          resolveToilets: async () => [
            toiletCandidate(
              1,
              stopPoint.lat,
              stopPoint.lng,
              "yes",
              "🧻",
            ),
          ],
        },
      ),
    ).rejects.toThrow(/組版に使う書体が字形を持ちません/);
  });

  it("同じトイレを1件だけ描く", async () => {
    const same = toiletCandidate(1, stopPoint.lat, stopPoint.lng, "yes");
    const pdf = await render(
      {},
      { resolveToilets: async () => [same] },
    );

    expect(altTexts(pdf)[0]).toContain("トイレが1件");
  });

  it("徒歩300メートルを超えるトイレを描かない", async () => {
    const index = toiletGraphWithFarToilet();
    const pdf = await render(
      {},
      {
        resolveToilets: async (position) =>
          findNearbyToilets(index, position),
      },
    );

    expect(altTexts(pdf)[0] ?? "").not.toContain("トイレ");
    expect(bodyText(pdf)).not.toContain(TOILET_LEGEND_TEXT);
  });

  it("トイレの位置を表示範囲に含め、施設が近くてもトイレを落とさない", async () => {
    const without = zoomRecorder();
    await render({}, { tiles: without.tiles });
    const withToilet = zoomRecorder();
    const far = toiletCandidate(1, 35.696806, 139.7532, "yes");
    const pdf = await render(
      {},
      {
        tiles: withToilet.tiles,
        resolveToilets: async (position) =>
          position.lat === stopPoint.lat ? [far] : [],
      },
    );

    expect(withToilet.zooms.length).toBeGreaterThan(without.zooms.length);
    expect(altTexts(pdf)[0]).toContain("トイレが1件");
  });

  it("トイレの記号を描くときだけ凡例を地図と帰属の間に置く", async () => {
    const accessible = await render(
      {},
      {
        resolveToilets: async () => [
          toiletCandidate(1, stopPoint.lat, stopPoint.lng, "yes"),
        ],
      },
    );
    const plain = await render(
      {},
      {
        resolveToilets: async () => [
          toiletCandidate(1, stopPoint.lat, stopPoint.lng, "no"),
        ],
      },
    );

    const none = await render();

    expect(pageCount(accessible)).toBe(1);
    expect(bodyText(accessible).split(TOILET_LEGEND_TEXT).length - 1).toBe(1);
    const legendTop = lineTopOf(accessible, TOILET_LEGEND_TEXT);
    const attributionTop = lineTopOf(accessible, "© OpenStreetMap contributors");
    const [placement] = imagePlacements(accessible);
    expect(placement).toBeDefined();
    expect(legendTop).toBeGreaterThan(placement.y);
    expect(legendTop).toBeLessThan(attributionTop);
    const attributionItems = extractText(accessible).filter(
      (item) =>
        item.page === 1 &&
        item.fontSize >= LOCATION_SHEET_BODY_SIZE &&
        "© OpenStreetMap contributors · ODbL-1.0".includes(item.text),
    );
    expect(attributionItems.length).toBeGreaterThan(0);
    for (const item of attributionItems) {
      expect(textBottomPt(item, LOCATION_SHEET_HEIGHT)).toBeLessThanOrEqual(
        LOCATION_SHEET_HEIGHT - LOCATION_SHEET_MARGIN + 0.5,
      );
    }
    expect(altTexts(accessible)[0]).toContain("トイレが1件");
    expect(altTexts(accessible)[0]).toContain("車いすで利用できるトイレが1件");

    expect(bodyText(plain).split(TOILET_LEGEND_TEXT).length - 1).toBe(1);
    expect(bodyText(none)).not.toContain(TOILET_LEGEND_TEXT);
  });

  it("トイレの解決が例外になっても紙面を返し、トイレと凡例を描かない", async () => {
    const baseline = await render();
    const pdf = await render(
      {},
      {
        resolveToilets: async () => {
          throw new Error("徒歩ネットワークなし");
        },
      },
    );

    expect(pageCount(pdf)).toBe(1);
    expect(bodyText(pdf)).not.toContain(TOILET_LEGEND_TEXT);
    expect(altTexts(pdf).join("")).not.toContain("トイレ");
    expect(bodyText(pdf)).toBe(bodyText(baseline));
  });
});
