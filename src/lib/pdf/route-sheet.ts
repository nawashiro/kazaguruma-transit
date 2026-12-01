/**
 * 1ページ目（ルート情報）と2ページ目（地図）を組む。
 *
 * 1ページ目はWebの結果ページの経路図と同じ縦の流れで組む。左に固定幅の時刻
 * 列、中央に縦線と役割のノード、右に地名と注記を置く。時刻のベースラインを
 * 行の上端に固定するので、本文が折り返しても時刻の横位置は動かない。
 *
 * 2ページ目は上半分が出発地から乗車停留所まで、下半分が降車停留所から
 * 目的地までの地図。地図の高さは見出しと帰属の実高を引いた残りから決め、
 * 帰属が版面の外へ出ないようにする。
 */

import PDFDocument from "pdfkit";
import type * as fontkit from "fontkit";

import { drawRunsOnBaseline } from "./baseline";
import { loadPrintFonts, type PrintFonts } from "./font-set";
import { breakLines } from "./line-break";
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
} from "./request";
import {
  HEADING_GLYPH_WIDTH,
  HEADING_MARKER_SIZE,
  GLYPH_PLACEHOLDER,
  drawMarkerGlyph,
  type MapEndpointKind,
} from "./icons";
import { rubySegments } from "./ruby";
import { structureApi } from "./structure";
import { splitRuns, type TextRun } from "./text-runs";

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
const LINE_HEIGHT = 1.7;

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

/** 行程の下に置くメモの欄。見出しと最初のメモの間に空ける行間（pt）。 */
const GAP_BEFORE_MEMO_SECTION = 6;
const GAP_BETWEEN_MEMOS = 2;
/** 見出し「コミュニティによるアドバイス」と、停留所名の行の間（pt）。 */
const GAP_AFTER_MEMO_HEADING = 2;

export interface RouteSheetOptions {
  readonly fontDirectory: string;
  readonly tiles: TileSource;
  readonly withMap: boolean;
}

interface Fonts {
  readonly regular: fontkit.Font;
  readonly bold: fontkit.Font;
  readonly fallback: fontkit.Font;
  readonly primary: fontkit.Font;
}

function toFonts(loaded: PrintFonts): Fonts {
  return {
    regular: loaded.primaryRegular,
    bold: loaded.primaryBold,
    fallback: loaded.fallback,
    primary: loaded.primaryRegular,
  };
}

/** 地名を得られないときに置く表記。結果ページの地点行と同じ関数で組み立てる。 */
function placeNameOrCoordinates(
  place: { label: string } | undefined,
  lat: number | undefined,
  lng: number | undefined,
): string | undefined {
  if (place !== undefined) {
    return place.label;
  }
  return lat === undefined || lng === undefined
    ? undefined
    : formatRoutePlaceCoordinates(lat, lng);
}

function runsFor(fonts: Fonts, text: string): TextRun[] {
  const primary = (character: string) =>
    fonts.primary.hasGlyphForCodePoint(character.codePointAt(0) ?? 0);
  const fallback = (character: string) =>
    fonts.fallback.hasGlyphForCodePoint(character.codePointAt(0) ?? 0);
  return splitRuns(text, primary, fallback);
}

/** 文字の幅をフォントサイズに対する比で返す。 */
function widthFunction(fonts: Fonts, font: fontkit.Font, fontSize: number) {
  return (character: string): number => {
    if (character === GLYPH_PLACEHOLDER) {
      return HEADING_GLYPH_WIDTH;
    }
    const target = fonts.primary.hasGlyphForCodePoint(
      character.codePointAt(0) ?? 0,
    )
      ? font
      : fonts.fallback;
    return (target.layout(character).advanceWidth / target.unitsPerEm) * fontSize;
  };
}

/** ルビの文字の大きさの、本文に対する比。 */
const RUBY_SCALE = 0.5;

/**
 * 読みのベースラインを、本文のベースラインから何倍上げるか。1を下回ると
 * 読みの下端が本文の字面に食い込み、読みと本文がつながって見える。
 */
const RUBY_RISE = 1.08;

/** 本文の字面の上端が、ベースラインから何倍の高さにあるか。 */
const INK_ASCENT = 0.88;

/** 読みの下端と本文の字面の上端の間に空ける隙間（pt）。 */
const RUBY_GAP = 1;

/**
 * 読みと印のための帯の高さ（pt）。段落はこの帯を上に空けてから本文を組む。
 * 空けないと、1行目の読みと印が前の段落に重なる。
 */
export function rubyHeadroom(fontSize: number): number {
  const rise = RUBY_RISE + RUBY_SCALE * INK_ASCENT - INK_ASCENT;
  return fontSize * rise + RUBY_GAP;
}

/** 段落が帯を要するか。読みか印を持つ段落だけが上を空ける。 */
function needsHeadroom(text: string, glyphs: readonly unknown[] = []): number {
  const hasRuby = rubySegments(text).some(
    (segment) => segment.ruby !== undefined,
  );
  return hasRuby || glyphs.length > 0 ? rubyHeadroom(SHEET_BODY_SIZE) : 0;
}

interface InlineGlyph {
  readonly kind: MapEndpointKind;
}

/** 読みの文字の大きさ。本文の大きさから決める。 */
export function rubySizeOf(fontSize: number): number {
  return Math.round(fontSize * RUBY_SCALE * 10) / 10;
}

/** 文字列の幅。印の位置には印の幅を数える。 */
function textWidth(
  fonts: Fonts,
  font: fontkit.Font,
  fontSize: number,
  text: string,
): number {
  const width = widthFunction(fonts, font, fontSize);
  return [...text].reduce((total, character) => total + width(character), 0);
}

/**
 * 1行を組む。字はベースラインに置き、読みは字の上へ、印は行の中央へ置く。
 * 印は`GLYPH_PLACEHOLDER`の位置に、`glyphs`の順で置く。
 */
function drawInlineLine(
  doc: PDFKit.PDFDocument,
  fonts: Fonts,
  line: string,
  options: {
    x: number;
    baselineY: number;
    fontSize: number;
    bold: boolean;
    glyphs: InlineGlyph[];
  },
): void {
  const font = options.bold ? fonts.bold : fonts.regular;
  const rubySize = rubySizeOf(options.fontSize);
  const write = (text: string, size: number, baselineY: number, x: number) =>
    drawRunsOnBaseline(
      doc as unknown as Parameters<typeof drawRunsOnBaseline>[0],
      runsFor(fonts, text),
      { x, baselineY, fontSize: size },
      { primary: font, fallback: fonts.fallback },
    );
  let cursor = options.x;

  for (const segment of rubySegments(line)) {
    for (const piece of segment.text.split(GLYPH_PLACEHOLDER)) {
      if (piece.length > 0) {
        const pieceWidth = textWidth(fonts, font, options.fontSize, piece);
        write(piece, options.fontSize, options.baselineY, cursor);
        if (segment.ruby !== undefined) {
          const rubyWidth = textWidth(fonts, font, rubySize, segment.ruby);
          write(
            segment.ruby,
            rubySize,
            options.baselineY - options.fontSize * RUBY_RISE,
            cursor + (pieceWidth - rubyWidth) / 2,
          );
        }
        cursor += pieceWidth;
      }
      const glyph = options.glyphs.shift();
      if (glyph !== undefined) {
        drawMarkerGlyph(doc, glyph.kind, {
          x: cursor + HEADING_MARKER_SIZE / 2,
          y: options.baselineY - options.fontSize * 0.34,
          size: HEADING_MARKER_SIZE,
        });
        cursor += HEADING_GLYPH_WIDTH;
      }
    }
  }
}

/** 段落を組む。禁則に合わせて折り返す。 */
function paragraph(
  doc: PDFKit.PDFDocument,
  fonts: Fonts,
  text: string,
  options: {
    x: number;
    y: number;
    width: number;
    fontSize: number;
    bold?: boolean;
    lineHeight?: number;
    glyphs?: readonly InlineGlyph[];
  },
): number {
  const font = options.bold === true ? fonts.bold : fonts.regular;
  const lines = breakLines(
    text,
    options.width,
    widthFunction(fonts, font, options.fontSize),
  );
  const lineHeight = (options.lineHeight ?? LINE_HEIGHT) * options.fontSize;
  const glyphs = [...(options.glyphs ?? [])];
  const headroom = needsHeadroom(text, glyphs);
  let baseline = options.y + headroom + options.fontSize;
  for (const line of lines) {
    drawInlineLine(doc, fonts, line, {
      x: options.x,
      baselineY: baseline,
      fontSize: options.fontSize,
      bold: options.bold === true,
      glyphs,
    });
    baseline += lineHeight;
  }
  return options.y + headroom + lines.length * lineHeight;
}

/** 折り返しを含めた段落の高さ。 */
function paragraphHeight(
  fonts: Fonts,
  text: string,
  options: {
    width: number;
    fontSize: number;
    bold?: boolean;
    lineHeight?: number;
    glyphs?: readonly unknown[];
  },
): number {
  const font = options.bold === true ? fonts.bold : fonts.regular;
  const lines = breakLines(
    text,
    options.width,
    widthFunction(fonts, font, options.fontSize),
  );
  return (
    needsHeadroom(text, options.glyphs) +
    lines.length * (options.lineHeight ?? LINE_HEIGHT) * options.fontSize
  );
}

/** 警告の語を囲む枠の、文字との間（pt）。 */
const WARNING_BOX_PADDING_X = 3;
const WARNING_BOX_PADDING_Y = 2;

/** 警告の語の枠と説明文の間（pt）。 */
const WARNING_BOX_GAP = 6;

/** 警告の枠の線の太さ（pt）。区切り線より太くしない。 */
const WARNING_BOX_LINE_WIDTH = 0.5;

interface WarningLayout {
  readonly badgeWidth: number;
  readonly boxHeight: number;
  /** 説明文を枠と同じ行へ置けるか。 */
  readonly sameLine: boolean;
}

/**
 * 警告1件の組み方。語の枠の寸法と、説明文を枠の右へ置けるかを決める。
 * 説明文が枠の右に収まらないときは、枠の下へ本文の幅で置く。
 */
function warningLayout(fonts: Fonts, warning: {
  readonly badge: string;
  readonly description: string;
}): WarningLayout {
  const badgeWidth =
    textWidth(fonts, fonts.bold, SHEET_BODY_SIZE, warning.badge) +
    WARNING_BOX_PADDING_X * 2;
  const descriptionWidth = textWidth(
    fonts,
    fonts.regular,
    SHEET_BODY_SIZE,
    warning.description,
  );
  return {
    badgeWidth,
    boxHeight: SHEET_BODY_SIZE * INK_ASCENT + SHEET_BODY_SIZE * 0.15 + WARNING_BOX_PADDING_Y * 2,
    sameLine:
      descriptionWidth <= BODY_WIDTH - badgeWidth - WARNING_BOX_GAP,
  };
}

/** 1行分の高さ。枠が行送りより高いときは枠の高さを採る。 */
function warningLineHeight(layout: WarningLayout): number {
  return Math.max(LINE_HEIGHT * SHEET_BODY_SIZE, layout.boxHeight);
}

function warningHeight(
  fonts: Fonts,
  warning: {
    readonly badge: string;
    readonly description: string;
  },
): number {
  const layout = warningLayout(fonts, warning);
  const headroom = rubyHeadroom(SHEET_BODY_SIZE);
  if (layout.sameLine) {
    return headroom + warningLineHeight(layout);
  }
  return (
    headroom +
    warningLineHeight(layout) +
    paragraphHeight(fonts, warning.description, {
      width: BODY_WIDTH,
      fontSize: SHEET_BODY_SIZE,
    })
  );
}

/**
 * 警告を組む。語を0.5ptの黒枠で囲み、説明文は枠の右か下へ置く。紙面は色相を
 * 持てないため、Webのバッジの色に代えて枠の形で本文と区別する。
 */
function drawWarning(
  doc: PDFKit.PDFDocument,
  fonts: Fonts,
  warning: {
    readonly badge: string;
    readonly description: string;
  },
  top: number,
): number {
  const layout = warningLayout(fonts, warning);
  const headroom = rubyHeadroom(SHEET_BODY_SIZE);
  const baseline = top + headroom + SHEET_BODY_SIZE;
  const lineHeight = warningLineHeight(layout);
  const boxTop =
    baseline - SHEET_BODY_SIZE * INK_ASCENT - WARNING_BOX_PADDING_Y;
  doc
    .rect(BODY_X, boxTop, layout.badgeWidth, layout.boxHeight)
    .lineWidth(WARNING_BOX_LINE_WIDTH)
    .strokeColor("#000000")
    .stroke();
  drawInlineLine(doc, fonts, warning.badge, {
    x: BODY_X + WARNING_BOX_PADDING_X,
    baselineY: baseline,
    fontSize: SHEET_BODY_SIZE,
    bold: true,
    glyphs: [],
  });
  const nextTop = top + headroom + lineHeight;
  if (layout.sameLine) {
    drawInlineLine(doc, fonts, warning.description, {
      x: BODY_X + layout.badgeWidth + WARNING_BOX_GAP,
      baselineY: baseline,
      fontSize: SHEET_BODY_SIZE,
      bold: false,
      glyphs: [],
    });
    return nextTop;
  }
  return paragraph(doc, fonts, warning.description, {
    x: BODY_X,
    y: nextTop,
    width: BODY_WIDTH,
    fontSize: SHEET_BODY_SIZE,
  });
}

/** メモの本文を1行に収める文字数。本文の幅を14ptの和文で割った数から、省略記号の分を引く。 */
const MEMO_LINE_CHARS = Math.max(
  1,
  Math.floor(BODY_WIDTH / SHEET_BODY_SIZE) - 1,
);

/**
 * メモの文面を1行に切り、収まらない部分を省略記号にする。Webの結果ページは
 * 何行でも載せるが、紙面は1ページに収めるため1行に限る。
 */
export function truncateMemo(content: string): string {
  const normalized = content.replace(/\s+/g, " ").trim();
  if (normalized.length === 0) {
    return "";
  }
  return normalized.length <= MEMO_LINE_CHARS
    ? normalized
    : `${normalized.slice(0, MEMO_LINE_CHARS - 1)}…`;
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
    const content = truncateMemo(memo.content);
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
  return [ROLE_LABEL[role], label, address]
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

/** 行の高さを測る。縦線を引く前に全体の高さを知るために使う。 */
/** 1つの部品の高さ。部品の種類で組む幅と行の高さが変わる。 */
function detailHeight(fonts: Fonts, detail: DetailBlock): number {
  if (detail.kind === "text") {
    return paragraphHeight(fonts, detail.text, {
      width: BODY_WIDTH,
      fontSize: SHEET_BODY_SIZE,
    });
  }
  return warningHeight(fonts, detail);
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
      drawRunsOnBaseline(
        doc as unknown as Parameters<typeof drawRunsOnBaseline>[0],
        runsFor(fonts, row.time),
        { x: SHEET_MARGIN, baselineY: y + SHEET_BODY_SIZE, fontSize: SHEET_BODY_SIZE },
        { primary: fonts.bold, fallback: fonts.fallback },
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
          : drawWarning(doc, fonts, detail, bodyY);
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
  const parts = [formatSheetDate(request.selectedDateTime)];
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

/**
 * メモの欄のうち、1ページ目の余白に収まる分を上から選ぶ。見出しから最後の
 * メモの本文までが余白の内側に収まるものだけを残し、入らないメモは省く。
 */
function fittingMemos(
  fonts: Fonts,
  memos: readonly SheetMemo[],
  top: number,
  width: number,
): SheetMemo[] {
  const limit = SHEET_HEIGHT - SHEET_MARGIN;
  const heading =
    paragraphHeight(fonts, MEMO_HEADING, {
      width,
      fontSize: SHEET_BODY_SIZE,
      bold: true,
    }) + GAP_AFTER_MEMO_HEADING;
  let y = top + GAP_BEFORE_MEMO_SECTION + heading;
  const fitting: SheetMemo[] = [];
  for (const memo of memos) {
    const height =
      paragraphHeight(fonts, memo.stopName, {
        width,
        fontSize: SHEET_BODY_SIZE,
      }) +
      paragraphHeight(fonts, memo.content, {
        width,
        fontSize: SHEET_BODY_SIZE,
      }) +
      GAP_BETWEEN_MEMOS;
    if (y + height > limit) {
      break;
    }
    fitting.push(memo);
    y += height;
  }
  return fitting;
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
      : fittingMemos(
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
  readonly startKind: "place" | "stop";
  readonly endKind: "place" | "stop";
  readonly headingHeight: number;
}

interface MapPlan {
  readonly sections: readonly MapSection[];
  readonly mapWidth: number;
  readonly mapHeight: number;
  readonly attributionHeight: number;
}

/** 2ページ目の配置を決める。地図の高さは見出しと帰属の実高から引く。 */
function planMapPage(
  fonts: Fonts,
  request: GeneratePdfRequest,
): MapPlan {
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

  const sections: MapSection[] = [];

  if (
    request.originLat !== undefined &&
    request.originLng !== undefined &&
    originStopLat !== undefined &&
    originStopLng !== undefined
  ) {
    const start: LngLat = [request.originLng, request.originLat];
    const end: LngLat = [Number(originStopLng), Number(originStopLat)];
    const path = request.walkPaths?.originToStop ?? [];
    sections.push({
      heading: `${GLYPH_PLACEHOLDER}${originName} から ${GLYPH_PLACEHOLDER}${request.originStop.stopName}`,
      glyphs: [{ kind: "place" }, { kind: "stop" }],
      alt: `出発地 ${originName} から乗車停留所 ${request.originStop.stopName} までの徒歩経路の地図。始点は地点の印、終点は停留所の印で示す。`,
      points: [start, end, ...path],
      path,
      start,
      end,
      startKind: "place",
      endKind: "stop",
      headingHeight: 0,
    });
  }

  if (
    request.destLat !== undefined &&
    request.destLng !== undefined &&
    destinationStopLat !== undefined &&
    destinationStopLng !== undefined
  ) {
    const start: LngLat = [
      Number(destinationStopLng),
      Number(destinationStopLat),
    ];
    const end: LngLat = [request.destLng, request.destLat];
    const path = request.walkPaths?.stopToDestination ?? [];
    sections.push({
      heading: `${GLYPH_PLACEHOLDER}${request.destinationStop.stopName} から ${GLYPH_PLACEHOLDER}${destinationName}`,
      glyphs: [{ kind: "stop" }, { kind: "place" }],
      alt: `降車停留所 ${request.destinationStop.stopName} から目的地 ${destinationName} までの徒歩経路の地図。始点は停留所の印、終点は地点の印で示す。`,
      points: [start, end, ...path],
      path,
      start,
      end,
      startKind: "stop",
      endKind: "place",
      headingHeight: 0,
    });
  }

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
  const count = Math.max(1, measured.length);
  const available = SHEET_HEIGHT - SHEET_MARGIN * 2;
  const reserved =
    measured.reduce((total, section) => total + section.headingHeight, 0) +
    count * (attributionHeight + GAP_BEFORE_ATTRIBUTION) +
    GAP_BETWEEN_FIGURES * Math.max(0, count - 1);
  const mapHeight = Math.max(120, (available - reserved) / count);

  return {
    sections: measured,
    mapWidth,
    mapHeight,
    attributionHeight,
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
        },
      ),
    );
    children.push(
      structure.struct("P", {}, () => {
        state.y = paragraph(doc, fonts, PRINT_MAP_ATTRIBUTION, {
          x,
          y: state.y + plan.mapHeight + GAP_BEFORE_ATTRIBUTION,
          width: plan.mapWidth,
          fontSize: SHEET_BODY_SIZE,
        });
        state.y += GAP_BETWEEN_FIGURES;
      }),
    );
  });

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
  const plan = withMap ? planMapPage(fonts, request) : undefined;
  const images: Buffer[] = [];
  if (plan !== undefined) {
    const pixels = mapPixelSize({
      width: plan.mapWidth,
      height: plan.mapHeight,
    });
    for (const section of plan.sections) {
      const viewport = mapViewport(section.points, pixels);
      images.push(
        await renderPrintMap({
          viewport,
          path: section.path,
          start: section.start,
          end: section.end,
          tiles: options.tiles,
          startKind: section.startKind,
          endKind: section.endKind,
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
      Title: `乗換案内 ${originName} → ${destinationName}`,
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
