/**
 * 1ページ目（ルート情報）と2ページ目（地図）を組む。
 *
 * 1ページ目はWebの結果ページと同じ情報を持つ。地点、時刻、路線、乗換、
 * 徒歩距離、階段と坂の警告、停留所のメモを、見出しと表で組む。
 *
 * 2ページ目は上半分が出発地から乗車停留所まで、下半分が降車停留所から
 * 目的地までの地図。地図の上に役割と地名を文字で置き、下に出典を置く。
 */

import PDFDocument from "pdfkit";
import type * as fontkit from "fontkit";

import { drawRunsOnBaseline } from "./baseline";
import { loadPrintFonts, type PrintFonts } from "./font-set";
import { breakLines } from "./line-break";
import {
  DEFAULT_MAP_HEIGHT,
  DEFAULT_MAP_WIDTH,
  mapViewport,
  type LngLat,
} from "./map-projection";
import { PRINT_MAP_ATTRIBUTION, renderPrintMap } from "./map-image";
import type { TileSource } from "./map-image";
import {
  formatSheetDate,
  formatSheetTime,
  shiftSheetTime,
  type GeneratePdfRequest,
} from "./request";
import { structureApi } from "./structure";
import { splitRuns, type TextRun } from "./text-runs";

/** A4縦の寸法（pt）。 */
export const SHEET_WIDTH = 595.28;
export const SHEET_HEIGHT = 841.89;

/** 紙面の余白（pt）。 */
export const SHEET_MARGIN = 24;

/** 本文の文字の大きさ（pt）。12ptは16pxに相当する。 */
export const SHEET_BODY_SIZE = 12;
const HEADING_SIZE = 16;
const LINE_HEIGHT = 1.7;

export interface RouteSheetOptions {
  readonly fontDirectory: string;
  readonly tiles: TileSource;
  readonly withMap: boolean;
  readonly mapSize?: { width: number; height: number };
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
    const target = fonts.primary.hasGlyphForCodePoint(
      character.codePointAt(0) ?? 0,
    )
      ? font
      : fonts.fallback;
    return (target.layout(character).advanceWidth / target.unitsPerEm) * fontSize;
  };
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
  },
): number {
  const font = options.bold === true ? fonts.bold : fonts.regular;
  const lines = breakLines(
    text,
    options.width,
    widthFunction(fonts, font, options.fontSize),
  );
  const lineHeight = (options.lineHeight ?? LINE_HEIGHT) * options.fontSize;
  let baseline = options.y + options.fontSize;
  for (const line of lines) {
    drawRunsOnBaseline(
      doc as unknown as Parameters<typeof drawRunsOnBaseline>[0],
      runsFor(fonts, line),
      { x: options.x, baselineY: baseline, fontSize: options.fontSize },
      { primary: font, fallback: fonts.fallback },
    );
    baseline += lineHeight;
  }
  return options.y + lines.length * lineHeight;
}

/** 折り返しを含めた段落の高さ。 */
function paragraphHeight(
  doc: PDFKit.PDFDocument,
  fonts: Fonts,
  text: string,
  options: { width: number; fontSize: number; bold?: boolean; lineHeight?: number },
): number {
  const font = options.bold === true ? fonts.bold : fonts.regular;
  const lines = breakLines(
    text,
    options.width,
    widthFunction(fonts, font, options.fontSize),
  );
  return lines.length * (options.lineHeight ?? LINE_HEIGHT) * options.fontSize;
}

/** メモの文面を2行に切り、収まらない部分を省略記号にする。 */
export function truncateMemo(content: string, maxLines = 2): string {
  const normalized = content.replace(/\s+/g, " ").trim();
  if (normalized.length === 0) {
    return "";
  }
  const limit = maxLines * 44;
  return normalized.length <= limit
    ? normalized
    : `${normalized.slice(0, limit - 1)}…`;
}

function walkLabel(
  meters: number | undefined,
  hasSteps: boolean | undefined,
  hasSteepSlope: boolean | undefined,
): string | undefined {
  const notes: string[] = [];
  if (meters !== undefined) {
    notes.push(`徒歩${Math.round(meters)}m`);
  }
  if (hasSteps === true) {
    notes.push("階段あり");
  }
  if (hasSteepSlope === true) {
    notes.push("勾配8%超の坂あり");
  }
  return notes.length === 0 ? undefined : notes.join("・");
}

function heading(
  doc: PDFKit.PDFDocument,
  fonts: Fonts,
  text: string,
  options: { x: number; y: number; width: number; fontSize: number },
): number {
  return paragraph(doc, fonts, text, { ...options, bold: true });
}

/** 1ページ目の本文を組む。 */
function sheetPage(
  doc: PDFKit.PDFDocument,
  fonts: Fonts,
  request: GeneratePdfRequest,
): void {
  const x = SHEET_MARGIN;
  const width = SHEET_WIDTH - SHEET_MARGIN * 2;
  const originName =
    request.originPlace?.label ?? request.originStop.stopName;
  const destinationName =
    request.destinationPlace?.label ?? request.destinationStop.stopName;

  const structure = structureApi(doc);
  structure.addStructure(
    structure.struct("Document", { lang: "ja-JP" }, [
      structure.struct("Sect", {}, () => {
        let y = SHEET_MARGIN;
        y = heading(
          doc,
          fonts,
          `${originName} → ${destinationName}`,
          { x, y, width, fontSize: HEADING_SIZE },
        );
        y = paragraph(
          doc,
          fonts,
          formatSheetDate(request.selectedDateTime),
          { x, y, width, fontSize: SHEET_BODY_SIZE },
        );
        y += 6;

        if (request.type === "none") {
          doc
            .moveTo(x, y)
            .lineTo(x + width, y)
            .lineWidth(0.75)
            .strokeColor("#111111")
            .stroke();
          y += 10;
          paragraph(
            doc,
            fonts,
            request.message ?? "この2つの地点を結ぶルートが見つかりませんでした。",
            { x, y, width, fontSize: SHEET_BODY_SIZE },
          );
          return;
        }

        const first = request.routes[0];
        const originWalk = walkLabel(
          request.originWalkMeters,
          request.originWalkHasSteps,
          request.originWalkHasSteepSlope,
        );
        const destinationWalk = walkLabel(
          request.destinationWalkMeters,
          request.destinationWalkHasSteps,
          request.destinationWalkHasSteepSlope,
        );

        const originWalkingMinutes = request.originStop.walkingTimeMinutes;
        y = placeRow(
          doc,
          fonts,
          {
            x,
            y,
            width,
            role: "出発地",
            label: originName,
            address: request.originPlace?.address,
            time:
              shiftSheetTime(
                first?.departureTime,
                originWalkingMinutes === undefined
                  ? undefined
                  : -originWalkingMinutes,
              ) ?? formatSheetTime(first?.departureTime),
            note: originWalk,
          },
        );

        y = stopRow(
          doc,
          fonts,
          { x, y, width },
          {
            time: formatSheetTime(first?.departureTime),
            stopName: request.originStop.stopName,
            routeName: first?.routeName,
            note: memoOf(request, request.originStop.stopName),
          },
        );

        let arrival = formatSheetTime(first?.arrivalTime);
        if (arrival === undefined && first?.departureTime !== undefined) {
          arrival = undefined;
        }
        const transfer = first?.transfers?.[0];
        const alightStop = transfer?.transferStop.stopName ?? request.destinationStop.stopName;
        y = stopRow(
          doc,
          fonts,
          { x, y, width },
          {
            time: arrival,
            stopName: alightStop,
            routeName: undefined,
            note: memoOf(request, alightStop),
          },
        );

        if (transfer !== undefined) {
          y = transferRow(doc, fonts, { x, y, width }, transfer.transferStop.stopName);
          y = stopRow(
            doc,
            fonts,
            { x, y, width },
            {
              time: formatSheetTime(transfer.nextRoute.departureTime),
              stopName: transfer.transferStop.stopName,
              routeName: transfer.nextRoute.routeName,
              note: memoOf(request, transfer.nextRoute.routeName),
            },
          );
          const finalStop = request.destinationStop.stopName;
          y = stopRow(
            doc,
            fonts,
            { x, y, width },
            {
              time: formatSheetTime(transfer.nextRoute.arrivalTime),
              stopName: finalStop,
              routeName: undefined,
              note: memoOf(request, finalStop),
            },
          );
        }

        const destinationWalkingMinutes =
          request.destinationStop.walkingTimeMinutes;
        y = placeRow(
          doc,
          fonts,
          {
            x,
            y,
            width,
            role: "目的地",
            label: destinationName,
            address: request.destinationPlace?.address,
            time:
              shiftSheetTime(
                lastArrival(request),
                destinationWalkingMinutes,
              ) ?? formatSheetTime(lastArrival(request)),
            note: destinationWalk,
          },
        );
      }),
    ]),
  );
}

function memoOf(request: GeneratePdfRequest, stopName: string): string | undefined {
  const memo = request.memoData?.[stopName];
  if (memo === undefined) {
    return undefined;
  }
  const text = truncateMemo(memo.content);
  return text.length === 0 ? undefined : text;
}

function lastArrival(request: GeneratePdfRequest): string | undefined {
  const first = request.routes[0];
  const transfer = first?.transfers?.[0];
  return transfer?.nextRoute.arrivalTime ?? first?.arrivalTime;
}

function rule(doc: PDFKit.PDFDocument, x: number, y: number, width: number): number {
  doc
    .moveTo(x, y)
    .lineTo(x + width, y)
    .lineWidth(0.5)
    .strokeColor("#999999")
    .stroke();
  return y + 6;
}

/** 地点の行。役割、表記、住所、徒歩の注記を組む。 */
function placeRow(
  doc: PDFKit.PDFDocument,
  fonts: Fonts,
  options: {
    x: number;
    y: number;
    width: number;
    role: string;
    label: string;
    address?: string;
    time?: string;
    note?: string;
  },
): number {
  const { x, width } = options;
  let y = options.y;
  const timeColumn = 56;
  const textWidth = width - timeColumn;

  y = paragraph(doc, fonts, options.role, {
    x,
    y,
    width: textWidth,
    fontSize: SHEET_BODY_SIZE,
    bold: true,
  });
  y = paragraph(doc, fonts, options.label, {
    x,
    y,
    width: textWidth,
    fontSize: SHEET_BODY_SIZE,
  });
  if (options.address !== undefined && options.address !== options.label) {
    y = paragraph(doc, fonts, options.address, {
      x,
      y,
      width: textWidth,
      fontSize: SHEET_BODY_SIZE,
    });
  }
  if (options.note !== undefined) {
    y = paragraph(doc, fonts, options.note, {
      x,
      y,
      width: textWidth,
      fontSize: SHEET_BODY_SIZE,
    });
  }
  if (options.time !== undefined) {
    drawRunsOnBaseline(
      doc as unknown as Parameters<typeof drawRunsOnBaseline>[0],
      runsFor(fonts, options.time),
      {
        x: x + width - timeColumn,
        baselineY: options.y + SHEET_BODY_SIZE,
        fontSize: SHEET_BODY_SIZE,
      },
      { primary: fonts.bold, fallback: fonts.fallback },
    );
  }
  return y + 4;
}

/** 停留所の行。時刻と停留所名、路線名、メモを組む。 */
function stopRow(
  doc: PDFKit.PDFDocument,
  fonts: Fonts,
  area: { x: number; y: number; width: number },
  options: {
    time?: string;
    stopName: string;
    routeName?: string;
    note?: string;
  },
): number {
  const timeColumn = 64;
  const x = area.x;
  let y = area.y;
  const textX = x + timeColumn;
  const textWidth = area.width - timeColumn;

  const timeText = options.time ?? "時刻不明";
  drawRunsOnBaseline(
    doc as unknown as Parameters<typeof drawRunsOnBaseline>[0],
    runsFor(fonts, timeText),
    { x, baselineY: y + SHEET_BODY_SIZE, fontSize: SHEET_BODY_SIZE },
    { primary: fonts.bold, fallback: fonts.fallback },
  );
  y = paragraph(doc, fonts, options.stopName, {
    x: textX,
    y,
    width: textWidth,
    fontSize: SHEET_BODY_SIZE,
    bold: true,
  });
  if (options.routeName !== undefined) {
    y = paragraph(doc, fonts, options.routeName, {
      x: textX,
      y,
      width: textWidth,
      fontSize: SHEET_BODY_SIZE,
    });
  }
  if (options.note !== undefined) {
    y = paragraph(doc, fonts, options.note, {
      x: textX,
      y,
      width: textWidth,
      fontSize: SHEET_BODY_SIZE,
    });
  }
  y = rule(doc, x, y, area.width);
  return y;
}

function transferRow(
  doc: PDFKit.PDFDocument,
  fonts: Fonts,
  area: { x: number; y: number; width: number },
  stopName: string,
): number {
  const y = paragraph(doc, fonts, `ここで乗り換え（${stopName}）`, {
    x: area.x,
    y: area.y,
    width: area.width,
    fontSize: SHEET_BODY_SIZE,
  });
  return y + 4;
}

/** 2ページ目の地図を組む。 */
async function mapPage(
  doc: PDFKit.PDFDocument,
  fonts: Fonts,
  request: GeneratePdfRequest,
  options: RouteSheetOptions,
): Promise<void> {
  const x = SHEET_MARGIN;
  const width = SHEET_WIDTH - SHEET_MARGIN * 2;
  const mapHeight = (SHEET_HEIGHT - SHEET_MARGIN * 2 - 80) / 2;
  const mapWidth = width;

  const originName = request.originPlace?.label ?? "出発地";
  const destinationName = request.destinationPlace?.label ?? "目的地";
  const originStopLat = request.originStop.stop_lat ?? request.originStop.lat;
  const originStopLng = request.originStop.stop_lon ?? request.originStop.lng;
  const destinationStopLat =
    request.destinationStop.stop_lat ?? request.destinationStop.lat;
  const destinationStopLng =
    request.destinationStop.stop_lon ?? request.destinationStop.lng;

  const sections: Array<{
    heading: string;
    alt: string;
    points: LngLat[];
    path: readonly LngLat[];
    start: LngLat;
    end: LngLat;
    startKind: "place" | "stop";
    endKind: "place" | "stop";
  }> = [];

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
      heading: `出発地 ${originName} から 乗車停留所 ${request.originStop.stopName}`,
      alt: `${originName}から${request.originStop.stopName}までの徒歩経路の地図`,
      points: [start, end, ...path],
      path,
      start,
      end,
      startKind: "place",
      endKind: "stop",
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
      heading: `降車停留所 ${request.destinationStop.stopName} から 目的地 ${destinationName}`,
      alt: `${request.destinationStop.stopName}から${destinationName}までの徒歩経路の地図`,
      points: [start, end, ...path],
      path,
      start,
      end,
      startKind: "stop",
      endKind: "place",
    });
  }

  const structure = structureApi(doc);
  doc.addPage();
  structure.addStructure(structure.struct("Sect", {}, () => {}));
  let y = SHEET_MARGIN;

  for (const section of sections) {
    const viewport = mapViewport(section.points, {
      width: options.mapSize?.width ?? DEFAULT_MAP_WIDTH,
      height: options.mapSize?.height ?? DEFAULT_MAP_HEIGHT,
    });
    const image = await renderPrintMap({
      viewport,
      path: section.path,
      start: section.start,
      end: section.end,
      tiles: options.tiles,
      startKind: section.startKind,
      endKind: section.endKind,
    });

    const headingHeight = paragraphHeight(doc, fonts, section.heading, {
      width,
      fontSize: SHEET_BODY_SIZE,
      bold: true,
    });
    structure.addStructure(
      structure.struct(
        "Figure",
        {
          alt: section.alt,
          bbox: [
            x,
            y + headingHeight,
            x + mapWidth,
            y + headingHeight + mapHeight,
          ],
        },
        () => {
          paragraph(doc, fonts, section.heading, {
            x,
            y,
            width,
            fontSize: SHEET_BODY_SIZE,
            bold: true,
          });
          doc.image(image, x, y + headingHeight, {
            width: mapWidth,
            height: mapHeight,
          });
          paragraph(doc, fonts, PRINT_MAP_ATTRIBUTION, {
            x,
            y: y + headingHeight + mapHeight + 2,
            width,
            fontSize: SHEET_BODY_SIZE,
          });
        },
      ),
    );
    y += headingHeight + mapHeight + 2 + SHEET_BODY_SIZE * LINE_HEIGHT + 12;
  }
}

/**
 * 紙面全体を組む。経路がなければ1ページだけ、経路があれば2ページ。
 */
export async function renderRouteSheet(
  request: GeneratePdfRequest,
  options: RouteSheetOptions,
): Promise<Buffer> {
  const loaded = loadPrintFonts(options.fontDirectory);
  const fonts = toFonts(loaded);
  const originName = request.originPlace?.label ?? request.originStop.stopName;
  const destinationName =
    request.destinationPlace?.label ?? request.destinationStop.stopName;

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
  if (options.withMap && request.type !== "none") {
    await mapPage(doc, fonts, request, options);
  }

  doc.end();
  await finished;
  return Buffer.concat(chunks);
}

export { SHEET_MARGIN as SHEET_PADDING };
