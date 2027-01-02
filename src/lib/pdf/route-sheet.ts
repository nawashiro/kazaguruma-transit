/**
 * 1ページ目（ルート情報）と2ページ目（地図）を組む。
 *
 * 1ページ目はWebの結果ページの経路図と同じ縦の流れで組む。左に固定幅の時刻
 * 列、中央に縦線と役割のノード、右に地名と注記を置く。時刻のベースラインを
 * 行の上端に固定するので、本文が折り返しても時刻の横位置は動かない。
 *
 * 2ページ目は上半分が出発地から乗車停留所まで、下半分が降車停留所から
 * 目的地までの地図。地図の高さは見出し、凡例、帰属の実高を引いた残りから
 * 決め、帰属が版面の外へ出ないようにする。
 */

import PDFDocument from "pdfkit";

import { drawTextOnBaseline } from "./baseline";
import { loadPrintFonts } from "./font-set";
import { mapPixelSize, mapViewport, type LngLat } from "./map-projection";
import { PRINT_MAP_ATTRIBUTION, renderPrintMap } from "./map-image";
import type { TileSource } from "./map-image";
import { formatRoutePlaceCoordinates } from "../transit/route-place-display";
import {
  SLOPE_WARNING,
  STEPS_WARNING,
  WALK_WARNING_LABEL,
  walkAccessLevel,
} from "../transit/walk-access-level";
import {
  formatSheetDate,
  formatSheetTime,
  shiftSheetTime,
  timeToMinutes,
  type GeneratePdfRequest,
  type PdfPlaceDisplay,
} from "./request";
import { stripRuby, withoutRuby } from "./ruby";
import { GLYPH_PLACEHOLDER } from "./icons";
import {
  TOILET_LEGEND,
  TOILET_LEGEND_GLYPHS,
  describePrintedToilets,
  resolvePrintedToilets,
  type PrintedMapToilet,
  type PrintedToiletResolver,
} from "./printed-toilets";
import { printedToiletLabelExtents } from "./printed-toilet-labels";
import { stepMarkPath } from "./step-marks";
import { structureApi } from "./structure";
import {
  drawWarning,
  paragraph,
  paragraphHeight,
  toFonts,
  warningHeight,
  type Fonts,
  type InlineGlyph,
} from "./typography";

/** A4縦の寸法（pt）。 */
export const SHEET_WIDTH = 595.28;
export const SHEET_HEIGHT = 841.89;

/** 紙面の余白（pt）。 */
export const SHEET_MARGIN = 24;

/**
 * 本文の文字の大きさ（pt）。12ptは16pxに相当する下限で、紙に刷って読む
 * 利用者（高齢者・障害者）に合わせて14ptを採る。
 */
export const SHEET_BODY_SIZE = 14;
const HEADING_SIZE = 20;
const MEMO_HEADING = "コミュニティによるアドバイス";

/** 縦のタイムラインの列の幅（pt）。 */
const TIME_COLUMN_WIDTH = 64;
const LINE_COLUMN_WIDTH = 24;
const BODY_X = SHEET_MARGIN + TIME_COLUMN_WIDTH + LINE_COLUMN_WIDTH;
const BODY_WIDTH = SHEET_WIDTH - SHEET_MARGIN * 2 - TIME_COLUMN_WIDTH - LINE_COLUMN_WIDTH;
const NODE_CENTER_X = SHEET_MARGIN + TIME_COLUMN_WIDTH + LINE_COLUMN_WIDTH / 2;
const NODE_RADIUS = 5;

/** 行のノードの中心を、行の上端からどれだけ下へ置くか。 */
const NODE_CENTER_OFFSET = SHEET_BODY_SIZE * 0.65;

/** 徒歩と乗換の区間を結ぶ線。 */
const WALK_LINE_WIDTH = 1;
const WALK_LINE_COLOR = "#999999";

/** バスの乗車区間を結ぶ線。徒歩より太く、濃くする。 */
const RIDE_LINE_WIDTH = 3;
const RIDE_LINE_COLOR = "#111111";

/**
 * 行と行の間。時刻の列と本文の列を分けて読ませるため、行送りとは別に空ける。
 * 徒歩区間の警告で行が増えるため、見出しの読みの帯と同じ6ptに詰める。
 */
const GAP_AFTER_ROW = 6;
const GAP_BETWEEN_FIGURES = 12;
const GAP_AFTER_SUMMARY = 4;
const GAP_AFTER_RULE = 6;
const GAP_BEFORE_ATTRIBUTION = 2;
const GAP_BEFORE_LEGEND = 2;

/** 行程の下に置くメモの欄。見出しと最初のメモの間に空ける行間（pt）。 */
const GAP_BEFORE_MEMO_SECTION = 6;
const GAP_BETWEEN_MEMOS = 2;
/** 見出し「コミュニティによるアドバイス」と、停留所名の行の間（pt）。 */
const GAP_AFTER_MEMO_HEADING = 2;

export interface RouteSheetOptions {
  readonly fontDirectory: string;
  readonly tiles: TileSource;
  readonly withMap: boolean;
  readonly resolveToilets?: PrintedToiletResolver;
}

/** 地名を得られないときに置く表記。結果ページの地点行と同じ関数で組み立てる。 */
function placeNameOrCoordinates(
  place: PdfPlaceDisplay | undefined,
  lat: number | undefined,
  lng: number | undefined,
): string | undefined {
  if (place !== undefined) {
    const plain =
      place.labelFromLocationIndex === true || /^緯度: /.test(place.label);
    return plain ? withoutRuby(place.label) : place.label;
  }
  return lat === undefined || lng === undefined
    ? undefined
    : withoutRuby(formatRoutePlaceCoordinates(lat, lng));
}

/** メモの文面の空白を詰める。紙面に収める行数は、組むときに高さから決める。 */
function normalizeMemo(content: string): string {
  return content.replace(/\s+/g, " ").trim();
}

/**
 * 徒歩区間の本文を、Webの結果ページの徒歩の欄と同じ順に積む。距離の行、
 * 階段の行、坂の行。距離が500mを超える区間は、距離と同じ行に遠さの警告を
 * 語として置く。警告の語と説明文は`walk-access-level`から取る。
 */
function walkBlocks(
  meters: number | undefined,
  hasSteps: boolean | undefined,
  hasSteepSlope: boolean | undefined,
): DetailBlock[] {
  const blocks: DetailBlock[] = [];
  if (meters !== undefined) {
    const level = walkAccessLevel(meters);
    const label = WALK_WARNING_LABEL[level];
    blocks.push(
      label === null
        ? { kind: "text", text: `${Math.round(meters)}m` }
        : { kind: "warning", badge: label, description: `${Math.round(meters)}m` },
    );
  }
  if (hasSteps === true) {
    blocks.push({ kind: "warning", ...STEPS_WARNING });
  }
  if (hasSteepSlope === true) {
    blocks.push({ kind: "warning", ...SLOPE_WARNING });
  }
  return blocks;
}

/** 停留所のメモ。見出しの下に、停留所名と本文を並べて置く。 */
interface SheetMemo {
  readonly stopName: string;
  readonly content: string;
}

/** 紙面に載せるメモ。本文は`maxLines`行まで組む。 */
interface FittedMemo extends SheetMemo {
  readonly maxLines: number;
}

/** メモ1件の、本文を`maxLines`行で組んだときの高さ。 */
function memoHeight(
  fonts: Fonts,
  memo: SheetMemo,
  width: number,
  maxLines?: number,
): number {
  return (
    GAP_AFTER_MEMO_HEADING +
    paragraphHeight(fonts, memo.stopName, {
      width,
      fontSize: SHEET_BODY_SIZE,
    }) +
    paragraphHeight(fonts, memo.content, {
      width,
      fontSize: SHEET_BODY_SIZE,
      maxLines,
    })
  );
}

/**
 * 停留所のメモを、乗降する停留所の順に集める。Webの結果ページは経路の下に
 * メモを独立した欄として並べるため、行程の行には混ぜない。
 */
function memosOf(request: GeneratePdfRequest): SheetMemo[] {
  const stopNames = [
    request.originStop.stopName,
    ...(request.routes[0]?.transfers ?? []).map(
      (transfer) => transfer.transferStop.stopName,
    ),
    request.destinationStop.stopName,
  ];
  const seen = new Set<string>();
  const memos: SheetMemo[] = [];
  for (const stopName of stopNames) {
    if (seen.has(stopName)) {
      continue;
    }
    seen.add(stopName);
    const memo = request.memoData?.[stopName];
    if (memo === undefined) {
      continue;
    }
    const content = normalizeMemo(memo.content);
    if (content.length > 0) {
      memos.push({ stopName, content });
    }
  }
  return memos;
}

function lastArrival(request: GeneratePdfRequest): string | undefined {
  const first = request.routes[0];
  const transfer = first?.transfers?.[0];
  return transfer?.nextRoute.arrivalTime ?? first?.arrivalTime;
}

/** タイムラインの行の役割。ノードの形と本文の先頭の語で区別する。 */
type RowRole = "origin" | "boarding" | "alighting" | "destination";

const ROLE_LABEL: Record<RowRole, string> = {
  origin: "出発地",
  boarding: "乗車",
  alighting: "降車",
  destination: "目的地",
};

/**
 * 行の本文に置く部品。注記の文字と、警報の語と説明文を区別する。警告の語は
 * 枠で囲むため、文字列だけでは表せない。
 */
export type DetailBlock =
  | { readonly kind: "text"; readonly text: string }
  | {
      readonly kind: "warning";
      readonly badge: string;
      readonly description: string;
    };

interface TimelineRow {
  readonly role: RowRole;
  readonly time?: string;
  /** 役割の語と地名を続けた見出し。 */
  readonly title: string;
  readonly details: readonly DetailBlock[];
}

/** 注記の文字を部品にする。値がなければ部品を作らない。 */
function textBlock(text: string | undefined): DetailBlock | undefined {
  return text === undefined ? undefined : { kind: "text", text };
}

function isDetailBlock(block: DetailBlock | undefined): block is DetailBlock {
  return block !== undefined;
}

/** 2つの時刻の差を分で返す。読めないときは何も返さない。 */
function minutesBetween(from: string | undefined, to: string | undefined): number | undefined {
  const start = timeToMinutes(from);
  const end = timeToMinutes(to);
  if (start === undefined || end === undefined) {
    return undefined;
  }
  return end - start;
}

/** 役割の語、地点表記、住所を続けた見出し。空の部品は落とす。 */
function placeTitle(
  role: RowRole,
  label: string,
  address: string | undefined,
): string {
  return [
    ROLE_LABEL[role],
    label,
    address === undefined ? undefined : withoutRuby(address),
  ]
    .filter((part) => part !== undefined && part.length > 0)
    .join(" ");
}

/** 1ページ目の本文に置く行を、上から順に組み立てる。 */
function buildTimelineRows(request: GeneratePdfRequest): TimelineRow[] {
  const first = request.routes[0];
  const originLabel =
    placeNameOrCoordinates(
      request.originPlace,
      request.originLat,
      request.originLng,
    ) ?? request.originStop.stopName;
  const destinationLabel =
    placeNameOrCoordinates(
      request.destinationPlace,
      request.destLat,
      request.destLng,
    ) ?? request.destinationStop.stopName;
  const originWalkingMinutes = request.originStop.walkingTimeMinutes;
  const destinationWalkingMinutes = request.destinationStop.walkingTimeMinutes;
  const transfer = first?.transfers?.[0];

  const rows: TimelineRow[] = [];
  rows.push({
    role: "origin",
    time:
      shiftSheetTime(first?.departureTime, originWalkingMinutes === undefined
        ? undefined
        : -originWalkingMinutes) ?? formatSheetTime(first?.departureTime),
    title: placeTitle("origin", originLabel, request.originPlace?.address),
    details: walkBlocks(
      request.originWalkMeters,
      request.originWalkHasSteps,
      request.originWalkHasSteepSlope,
    ),
  });

  rows.push({
    role: "boarding",
    time: formatSheetTime(first?.departureTime) ?? "時刻不明",
    title: `${ROLE_LABEL.boarding} ${request.originStop.stopName}`,
    details: [textBlock(first?.routeName)].filter(isDetailBlock),
  });

  const alightStop = transfer?.transferStop.stopName ?? request.destinationStop.stopName;
  const wait = minutesBetween(first?.arrivalTime, transfer?.nextRoute.departureTime);
  const transferNote =
    transfer === undefined
      ? undefined
      : wait === undefined
        ? "ここで乗り換え"
        : `ここで乗り換え・待ち${wait}分`;
  rows.push({
    role: "alighting",
    time: formatSheetTime(first?.arrivalTime) ?? "時刻不明",
    title: `${ROLE_LABEL.alighting} ${alightStop}`,
    details: [textBlock(transferNote)].filter(isDetailBlock),
  });

  if (transfer !== undefined) {
    rows.push({
      role: "boarding",
      time: formatSheetTime(transfer.nextRoute.departureTime) ?? "時刻不明",
      title: `${ROLE_LABEL.boarding} ${transfer.transferStop.stopName}`,
      details: [textBlock(transfer.nextRoute.routeName)].filter(isDetailBlock),
    });
    rows.push({
      role: "alighting",
      time: formatSheetTime(transfer.nextRoute.arrivalTime) ?? "時刻不明",
      title: `${ROLE_LABEL.alighting} ${request.destinationStop.stopName}`,
      details: [],
    });
  }

  rows.push({
    role: "destination",
    time:
      shiftSheetTime(lastArrival(request), destinationWalkingMinutes) ??
      formatSheetTime(lastArrival(request)),
    title: placeTitle(
      "destination",
      destinationLabel,
      request.destinationPlace?.address,
    ),
    details: walkBlocks(
      request.destinationWalkMeters,
      request.destinationWalkHasSteps,
      request.destinationWalkHasSteepSlope,
    ),
  });

  return rows;
}

/** 経路の紙面で警告を組む位置と幅。本文の列に揃える。 */
function warningFrame() {
  return { x: BODY_X, width: BODY_WIDTH, fontSize: SHEET_BODY_SIZE };
}

/** 行の高さを測る。縦線を引く前に全体の高さを知るために使う。 */
/** 1つの部品の高さ。部品の種類で組む幅と行の高さが変わる。 */
function detailHeight(fonts: Fonts, detail: DetailBlock): number {
  if (detail.kind === "text") {
    return paragraphHeight(fonts, detail.text, {
      width: BODY_WIDTH,
      fontSize: SHEET_BODY_SIZE,
    });
  }
  return warningHeight(fonts, detail, warningFrame());
}

function measureRows(fonts: Fonts, rows: readonly TimelineRow[]): number[] {
  return rows.map((row) => {
    const titleHeight = paragraphHeight(fonts, row.title, {
      width: BODY_WIDTH,
      fontSize: SHEET_BODY_SIZE,
      bold: true,
    });
    const details = row.details.reduce(
      (total, detail) => total + detailHeight(fonts, detail),
      0,
    );
    return titleHeight + details + GAP_AFTER_ROW;
  });
}

/** 縦線の区間。行の役割から、乗車の区間かどうかを決める。 */
interface TimelineSegment {
  readonly from: number;
  readonly to: number;
  readonly ride: boolean;
}

/**
 * 縦線を引く区間を返す。乗車の行から降車の行までの間だけを、バスの区間と
 * みなす。徒歩と乗換の区間は細く淡い線のままにする。
 */
export function timelineSegments(rows: readonly { role: RowRole }[]): TimelineSegment[] {
  return rows.slice(1).map((row, index) => ({
    from: index,
    to: index + 1,
    ride: rows[index].role === "boarding" && row.role === "alighting",
  }));
}

function drawNode(
  doc: PDFKit.PDFDocument,
  y: number,
  role: RowRole,
): void {
  const isRide = role === "boarding" || role === "alighting";
  const circle = doc.circle(NODE_CENTER_X, y, NODE_RADIUS);
  if (isRide) {
    circle.fillColor("#000000").fill();
    return;
  }
  circle
    .lineWidth(1.5)
    .fillColor("#ffffff")
    .strokeColor("#000000")
    .fillAndStroke();
}

/**
 * タイムラインを組む。縦線を先に引き、その上に行とノードを置く。時刻は列の
 * 左端から、行の上端のベースラインに載せる。
 */
function drawTimeline(
  doc: PDFKit.PDFDocument,
  fonts: Fonts,
  rows: readonly TimelineRow[],
  heights: readonly number[],
  top: number,
): number {
  const centers: number[] = [];
  let cursor = top;
  for (const height of heights) {
    centers.push(cursor + NODE_CENTER_OFFSET);
    cursor += height;
  }

  for (const segment of timelineSegments(rows)) {
    const style = segment.ride
      ? { width: RIDE_LINE_WIDTH, color: RIDE_LINE_COLOR }
      : { width: WALK_LINE_WIDTH, color: WALK_LINE_COLOR };
    doc
      .moveTo(NODE_CENTER_X, centers[segment.from])
      .lineTo(NODE_CENTER_X, centers[segment.to])
      .lineWidth(style.width)
      .strokeColor(style.color)
      .stroke();
  }

  let y = top;
  for (const [index, row] of rows.entries()) {
    if (row.time !== undefined) {
      drawTextOnBaseline(
        doc as unknown as Parameters<typeof drawTextOnBaseline>[0],
        row.time,
        { x: SHEET_MARGIN, baselineY: y + SHEET_BODY_SIZE, fontSize: SHEET_BODY_SIZE },
        fonts.bold,
      );
    }
    drawNode(doc, centers[index], row.role);
    let bodyY = paragraph(doc, fonts, row.title, {
      x: BODY_X,
      y,
      width: BODY_WIDTH,
      fontSize: SHEET_BODY_SIZE,
      bold: true,
    });
    for (const detail of row.details) {
      bodyY =
        detail.kind === "text"
          ? paragraph(doc, fonts, detail.text, {
              x: BODY_X,
              y: bodyY,
              width: BODY_WIDTH,
              fontSize: SHEET_BODY_SIZE,
            })
          : drawWarning(doc, fonts, detail, bodyY, warningFrame());
    }
    y += heights[index];
  }
  return y + GAP_AFTER_ROW;
}

function rule(doc: PDFKit.PDFDocument, x: number, y: number, width: number): number {
  doc
    .moveTo(x, y)
    .lineTo(x + width, y)
    .lineWidth(0.5)
    .strokeColor("#999999")
    .stroke();
  return y + GAP_AFTER_RULE;
}

/**
 * 要約の行。日付、所要、乗換の回数を並べる。出発と到着の時刻は行程の行に
 * あるので、ここでは繰り返さない。
 */
function summaryLine(request: GeneratePdfRequest): string {
  const date = formatSheetDate(request.selectedDateTime);
  if (request.type === "none") {
    return date;
  }
  const parts = [date];
  const duration = minutesBetween(
    request.routes[0]?.departureTime,
    lastArrival(request),
  );
  if (duration !== undefined) {
    parts.push(`所要${duration}分`);
  }
  parts.push(`乗換${request.transfers}回`);
  return parts.join("　");
}

/**
 * 行程を組み終えた高さ。メモの欄をその下へ置くため、組む前に見積もる。
 * `drawTimeline`と同じ順に高さを足す。
 */
function timelineBottom(
  fonts: Fonts,
  request: GeneratePdfRequest,
  rows: readonly TimelineRow[],
  heights: readonly number[],
  width: number,
): number {
  const originName =
    placeNameOrCoordinates(
      request.originPlace,
      request.originLat,
      request.originLng,
    ) ?? request.originStop.stopName;
  const destinationName =
    placeNameOrCoordinates(
      request.destinationPlace,
      request.destLat,
      request.destLng,
    ) ?? request.destinationStop.stopName;
  const title = paragraphHeight(
    fonts,
    `${originName} → ${destinationName}`,
    { width, fontSize: HEADING_SIZE, bold: true },
  );
  const summary =
    paragraphHeight(fonts, summaryLine(request), {
      width,
      fontSize: SHEET_BODY_SIZE,
    }) +
    GAP_AFTER_SUMMARY +
    GAP_AFTER_RULE;
  const heading = paragraphHeight(fonts, "行程", {
    width,
    fontSize: SHEET_BODY_SIZE,
    bold: true,
  });
  return (
    SHEET_MARGIN +
    title +
    summary +
    heading +
    heights.reduce((total, height) => total + height, 0) +
    GAP_AFTER_ROW
  );
}

/** 停留所`count`件を、それぞれ本文1行で組んだときの高さ。 */
function minimumMemosHeight(
  fonts: Fonts,
  memos: readonly SheetMemo[],
  width: number,
  count: number,
): number {
  let total = 0;
  for (const [index, memo] of memos.entries()) {
    if (index >= count) {
      break;
    }
    total += memoHeight(fonts, memo, width, 1);
    if (index > 0) {
      total += GAP_BETWEEN_MEMOS;
    }
  }
  return total;
}

/** 予約した1行に加えて、余りで何行まで組めるかを返す。 */
function contentLinesWithin(
  fonts: Fonts,
  memo: SheetMemo,
  width: number,
  minimum: number,
  extra: number,
): number {
  if (extra <= 0) {
    return 1;
  }
  let low = 1;
  let high = Math.max(1, memo.content.length);
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    const height = memoHeight(fonts, memo, width, middle);
    if (height - minimum <= extra) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return low;
}

/**
 * 余白に収まる範囲で、各停留所の本文の行数を決める。まず全件の本文1行を
 * 確保し、余りを乗降順に配る。全件の1行が入らないときは、乗降順に本文1行を
 * 確保できる停留所までを載せる。
 */
function fitMemos(
  fonts: Fonts,
  memos: readonly SheetMemo[],
  top: number,
  width: number,
): FittedMemo[] {
  const limit = SHEET_HEIGHT - SHEET_MARGIN;
  const headingHeight = paragraphHeight(fonts, MEMO_HEADING, {
    width,
    fontSize: SHEET_BODY_SIZE,
    bold: true,
  });
  const budget = limit - (top + GAP_BEFORE_MEMO_SECTION + headingHeight);
  if (budget <= 0 || memos.length === 0) {
    return [];
  }

  let count = 0;
  while (
    count < memos.length &&
    minimumMemosHeight(fonts, memos, width, count + 1) <= budget
  ) {
    count += 1;
  }
  if (count === 0) {
    return [];
  }

  let extra = budget - minimumMemosHeight(fonts, memos, width, count);
  const fitted: FittedMemo[] = [];
  for (const [index, memo] of memos.entries()) {
    if (index >= count) {
      break;
    }
    const minimum = memoHeight(fonts, memo, width, 1);
    const maxLines = contentLinesWithin(fonts, memo, width, minimum, extra);
    extra -= memoHeight(fonts, memo, width, maxLines) - minimum;
    fitted.push({ ...memo, maxLines });
  }
  return fitted;
}

/** 1ページ目の本文を組む。 */
function sheetPage(
  doc: PDFKit.PDFDocument,
  fonts: Fonts,
  request: GeneratePdfRequest,
): void {
  const x = SHEET_MARGIN;
  const width = BODY_WIDTH + TIME_COLUMN_WIDTH + LINE_COLUMN_WIDTH;
  const originName =
    placeNameOrCoordinates(
      request.originPlace,
      request.originLat,
      request.originLng,
    ) ?? request.originStop.stopName;
  const destinationName =
    placeNameOrCoordinates(
      request.destinationPlace,
      request.destLat,
      request.destLng,
    ) ?? request.destinationStop.stopName;
  const structure = structureApi(doc);
  const state = { y: SHEET_MARGIN };
  const rows =
    request.type === "none" ? undefined : buildTimelineRows(request);
  const heights = rows === undefined ? undefined : measureRows(fonts, rows);

  const children: PDFKit.PDFStructureElement[] = [
    structure.struct("H1", {}, () => {
      state.y = paragraph(doc, fonts, `${originName} → ${destinationName}`, {
        x,
        y: state.y,
        width,
        fontSize: HEADING_SIZE,
        bold: true,
      });
    }),
    structure.struct("P", {}, () => {
      state.y = paragraph(doc, fonts, summaryLine(request), {
        x,
        y: state.y,
        width,
        fontSize: SHEET_BODY_SIZE,
      });
      state.y += GAP_AFTER_SUMMARY;
      state.y = rule(doc, x, state.y, width);
    }),
  ];

  if (rows === undefined || heights === undefined) {
    children.push(
      structure.struct("P", {}, () => {
        state.y = paragraph(
          doc,
          fonts,
          request.message ?? "この2つの地点を結ぶルートが見つかりませんでした。",
          { x, y: state.y, width, fontSize: SHEET_BODY_SIZE },
        );
      }),
    );
  } else {
    children.push(
      structure.struct("H2", {}, () => {
        state.y = paragraph(doc, fonts, "行程", {
          x,
          y: state.y,
          width,
          fontSize: SHEET_BODY_SIZE,
          bold: true,
        });
      }),
      structure.struct("P", {}, () => {
        state.y = drawTimeline(doc, fonts, rows, heights, state.y);
      }),
    );
  }

  const memos =
    rows === undefined || heights === undefined
      ? []
      : fitMemos(
          fonts,
          memosOf(request),
          timelineBottom(fonts, request, rows, heights, width),
          width,
        );
  if (memos.length > 0) {
    children.push(
      structure.struct("H2", {}, () => {
        state.y = paragraph(doc, fonts, MEMO_HEADING, {
          x,
          y: state.y + GAP_BEFORE_MEMO_SECTION,
          width,
          fontSize: SHEET_BODY_SIZE,
          bold: true,
        });
      }),
    );
    for (const memo of memos) {
      children.push(
        structure.struct("H3", {}, () => {
          state.y = paragraph(doc, fonts, memo.stopName, {
            x,
            y: state.y + GAP_AFTER_MEMO_HEADING,
            width,
            fontSize: SHEET_BODY_SIZE,
          });
        }),
        structure.struct("P", {}, () => {
          state.y = paragraph(doc, fonts, memo.content, {
            x,
            y: state.y,
            width,
            fontSize: SHEET_BODY_SIZE,
            maxLines: memo.maxLines,
          });
          state.y += GAP_BETWEEN_MEMOS;
        }),
      );
    }
  }

  structure.addStructure(
    structure.struct("Document", { lang: "ja-JP" }, [
      structure.struct("Sect", {}, children),
    ]),
  );
}

interface MapSection {
  readonly heading: string;
  readonly glyphs: readonly InlineGlyph[];
  readonly alt: string;
  readonly points: readonly LngLat[];
  readonly path: readonly LngLat[];
  readonly start: LngLat;
  readonly end: LngLat;
  readonly startStep: number;
  readonly endStep: number;
  readonly headingHeight: number;
  readonly toilets: readonly PrintedMapToilet[];
}

/** 2ページ目に描く徒歩の区間1つ分。番号はこの並びの順に振る。 */
interface MapLeg {
  readonly startRole: string;
  readonly startName: string;
  readonly start: LngLat;
  readonly endRole: string;
  readonly endName: string;
  readonly end: LngLat;
  readonly path: readonly LngLat[];
}

interface MapPlan {
  readonly sections: readonly MapSection[];
  readonly mapWidth: number;
  readonly mapHeight: number;
  readonly attributionHeight: number;
  readonly showLegend: boolean;
}

/** 2ページ目の配置を決める。地図の高さは見出し、凡例、帰属の実高から引く。 */
async function planMapPage(
  fonts: Fonts,
  request: GeneratePdfRequest,
  resolveToilets: PrintedToiletResolver,
): Promise<MapPlan> {
  const mapWidth = BODY_WIDTH + TIME_COLUMN_WIDTH + LINE_COLUMN_WIDTH;
  const originName =
    placeNameOrCoordinates(
      request.originPlace,
      request.originLat,
      request.originLng,
    ) ?? request.originStop.stopName;
  const destinationName =
    placeNameOrCoordinates(
      request.destinationPlace,
      request.destLat,
      request.destLng,
    ) ?? request.destinationStop.stopName;
  const originStopLat = request.originStop.stop_lat ?? request.originStop.lat;
  const originStopLng = request.originStop.stop_lon ?? request.originStop.lng;
  const destinationStopLat =
    request.destinationStop.stop_lat ?? request.destinationStop.lat;
  const destinationStopLng =
    request.destinationStop.stop_lon ?? request.destinationStop.lng;

  const legs: MapLeg[] = [];

  if (
    request.originLat !== undefined &&
    request.originLng !== undefined &&
    originStopLat !== undefined &&
    originStopLng !== undefined
  ) {
    const path = request.walkPaths?.originToStop ?? [];
    legs.push({
      startRole: "出発地",
      startName: originName,
      start: [request.originLng, request.originLat],
      endRole: "乗車停留所",
      endName: request.originStop.stopName,
      end: [Number(originStopLng), Number(originStopLat)],
      path,
    });
  }

  if (
    request.destLat !== undefined &&
    request.destLng !== undefined &&
    destinationStopLat !== undefined &&
    destinationStopLng !== undefined
  ) {
    const path = request.walkPaths?.stopToDestination ?? [];
    legs.push({
      startRole: "降車停留所",
      startName: request.destinationStop.stopName,
      start: [Number(destinationStopLng), Number(destinationStopLat)],
      endRole: "目的地",
      endName: destinationName,
      end: [request.destLng, request.destLat],
      path,
    });
  }

  const legToilets = await Promise.all(
    legs.map((leg) =>
      resolvePrintedToilets(
        [
          { lat: leg.start[1], lng: leg.start[0] },
          { lat: leg.end[1], lng: leg.end[0] },
        ],
        resolveToilets,
      ),
    ),
  );
  const sections: MapSection[] = legs.map((leg, index) => {
    const startStep = index * 2 + 1;
    const endStep = startStep + 1;
    const toilets = legToilets[index] ?? [];
    const toiletText = describePrintedToilets(toilets);
    return {
      heading: `${GLYPH_PLACEHOLDER}${leg.startName} から ${GLYPH_PLACEHOLDER}${leg.endName}`,
      glyphs: [{ step: startStep }, { step: endStep }],
      alt: `${leg.startRole} ${leg.startName} の番号${startStep}から、${leg.endRole} ${leg.endName} の番号${endStep}までの徒歩経路の地図。${toiletText ?? ""}`,
      points: [
        leg.start,
        leg.end,
        ...leg.path,
        ...toilets.map((toilet) => toilet.position),
      ],
      path: leg.path,
      start: leg.start,
      end: leg.end,
      startStep,
      endStep,
      headingHeight: 0,
      toilets,
    };
  });

  const measured = sections.map((section) => ({
    ...section,
    headingHeight: paragraphHeight(fonts, section.heading, {
      width: mapWidth,
      fontSize: SHEET_BODY_SIZE,
      bold: true,
      glyphs: section.glyphs,
    }),
  }));
  const attributionHeight = paragraphHeight(fonts, PRINT_MAP_ATTRIBUTION, {
    width: mapWidth,
    fontSize: SHEET_BODY_SIZE,
  });
  const legendHeight = paragraphHeight(fonts, TOILET_LEGEND, {
    width: mapWidth,
    fontSize: SHEET_BODY_SIZE,
    glyphs: TOILET_LEGEND_GLYPHS,
  });
  const showLegend = measured.some((section) => section.toilets.length > 0);
  const count = Math.max(1, measured.length);
  const available = SHEET_HEIGHT - SHEET_MARGIN * 2;
  const reserved =
    measured.reduce((total, section) => total + section.headingHeight, 0) +
    GAP_BETWEEN_FIGURES * Math.max(0, count - 1) +
    (showLegend ? GAP_BEFORE_LEGEND + legendHeight : 0) +
    GAP_BEFORE_ATTRIBUTION +
    attributionHeight;
  const mapHeight = Math.max(120, (available - reserved) / count);

  return {
    sections: measured,
    mapWidth,
    mapHeight,
    attributionHeight,
    showLegend,
  };
}

/** 2ページ目の地図を組む。計画と画像は先に用意し、組むのは同期で行う。 */
function mapPage(
  doc: PDFKit.PDFDocument,
  fonts: Fonts,
  plan: MapPlan,
  images: readonly Buffer[],
): void {
  const x = SHEET_MARGIN;
  const structure = structureApi(doc);
  const state = { y: SHEET_MARGIN };
  const children: PDFKit.PDFStructureElement[] = [];

  plan.sections.forEach((section, index) => {
    children.push(
      structure.struct("H2", {}, () => {
        state.y = paragraph(doc, fonts, section.heading, {
          x,
          y: state.y,
          width: plan.mapWidth,
          fontSize: SHEET_BODY_SIZE,
          bold: true,
          glyphs: section.glyphs,
        });
      }),
    );
    children.push(
      structure.struct(
        "Figure",
        {
          alt: section.alt,
          bbox: [x, state.y, x + plan.mapWidth, state.y + plan.mapHeight],
        },
        () => {
          doc.image(images[index], x, state.y, {
            width: plan.mapWidth,
            height: plan.mapHeight,
          });
          state.y += plan.mapHeight;
          if (index < plan.sections.length - 1) {
            state.y += GAP_BETWEEN_FIGURES;
          }
        },
      ),
    );
  });
  if (plan.showLegend) {
    children.push(
      structure.struct("P", {}, () => {
        state.y += GAP_BEFORE_LEGEND;
        state.y = paragraph(doc, fonts, TOILET_LEGEND, {
          x,
          y: state.y,
          width: plan.mapWidth,
          fontSize: SHEET_BODY_SIZE,
          glyphs: TOILET_LEGEND_GLYPHS,
        });
      }),
    );
  }
  children.push(
    structure.struct("P", {}, () => {
      state.y = paragraph(doc, fonts, PRINT_MAP_ATTRIBUTION, {
        x,
        y: state.y + GAP_BEFORE_ATTRIBUTION,
        width: plan.mapWidth,
        fontSize: SHEET_BODY_SIZE,
      });
    }),
  );

  doc.addPage();
  structure.addStructure(structure.struct("Sect", {}, children));
}

/**
 * 紙面全体を組む。経路がなければ1ページだけ、経路があれば2ページ。
 * 地図の画像は、記録を組む前に用意する。記録の組み立ては同期で進める。
 */
export async function renderRouteSheet(
  request: GeneratePdfRequest,
  options: RouteSheetOptions,
): Promise<Buffer> {
  const loaded = loadPrintFonts(options.fontDirectory);
  const fonts = toFonts(loaded);
  const originName =
    placeNameOrCoordinates(
      request.originPlace,
      request.originLat,
      request.originLng,
    ) ?? request.originStop.stopName;
  const destinationName =
    placeNameOrCoordinates(
      request.destinationPlace,
      request.destLat,
      request.destLng,
    ) ?? request.destinationStop.stopName;

  const withMap = options.withMap && request.type !== "none";
  const resolveToilets: PrintedToiletResolver =
    options.resolveToilets ?? (async () => []);
  const plan = withMap
    ? await planMapPage(fonts, request, resolveToilets)
    : undefined;
  const images: Buffer[] = [];
  if (plan !== undefined) {
    const pixels = mapPixelSize({
      width: plan.mapWidth,
      height: plan.mapHeight,
    });
    for (const section of plan.sections) {
      const viewport = mapViewport(section.points, pixels, {
        extents: printedToiletLabelExtents(section.toilets, fonts.bold),
      });
      images.push(
        await renderPrintMap({
          viewport,
          path: section.path,
          start: section.start,
          end: section.end,
          tiles: options.tiles,
          startMark: {
            step: section.startStep,
            path: stepMarkPath(fonts.bold, section.startStep),
          },
          endMark: {
            step: section.endStep,
            path: stepMarkPath(fonts.bold, section.endStep),
          },
          toilets: section.toilets,
          toiletNameFont: fonts.bold,
        }),
      );
    }
  }

  const doc = new PDFDocument({
    size: "A4",
    margin: 0,
    pdfVersion: "1.7",
    tagged: true,
    lang: "ja-JP",
    displayTitle: true,
    info: {
      Title: `乗換案内 ${stripRuby(originName)} → ${stripRuby(destinationName)}`,
      Author: "kazaguruma-transit",
    },
  });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<void>((resolve) => doc.on("end", () => resolve()));

  sheetPage(doc, fonts, request);
  if (plan !== undefined) {
    mapPage(doc, fonts, plan, images);
  }

  doc.end();
  await finished;
  return Buffer.concat(chunks);
}

export { SHEET_MARGIN as SHEET_PADDING };
