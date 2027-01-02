/**
 * 場所のアクセス紙面。A4縦1ページに、施設名、最寄りのバス停、徒歩距離、
 * 階段か坂の警告を検出したときだけ道のりの障害、停留所から施設までの徒歩経路の
 * 地図、車いすの絵のトイレを描くときだけ凡例、地図の帰属を組む。バスを降りた
 * あとに手元で読むための1枚で、乗車の行程は置かない。
 */

import PDFDocument from "pdfkit";

import { loadPrintFonts } from "./font-set";
import { GLYPH_PLACEHOLDER, type MapEndpointKind } from "./icons";
import { PRINT_MAP_ATTRIBUTION, renderPrintMap } from "./map-image";
import { mapPixelSize, mapViewport, type LngLat } from "./map-projection";
import type { TileSource } from "./map-image";
import {
  TOILET_LEGEND,
  TOILET_LEGEND_GLYPHS,
  describePrintedToilets,
  resolvePrintedToilets,
  type PrintedMapToilet,
  type PrintedToiletResolver,
} from "./printed-toilets";
import { printedToiletLabelExtents } from "./printed-toilet-labels";
import {
  SLOPE_WARNING,
  STEPS_WARNING,
  WALK_WARNING_LABEL,
  walkAccessLevel,
} from "../transit/walk-access-level";
import type { LocationAccessSheetRequest } from "./location-access-request";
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

/** A4縦の寸法（pt）。経路の紙面と同じ。 */
export const LOCATION_SHEET_WIDTH = 595.28;
export const LOCATION_SHEET_HEIGHT = 841.89;

/** 紙面の余白（pt）。 */
export const LOCATION_SHEET_MARGIN = 24;

/** 本文の文字の大きさ（pt）。16pxに相当する12ptを下回らず、14ptを採る。 */
export const LOCATION_SHEET_BODY_SIZE = 14;

const HEADING_SIZE = 20;
const CONTENT_WIDTH = LOCATION_SHEET_WIDTH - LOCATION_SHEET_MARGIN * 2;
const GAP_AFTER_HEADING = 12;
const GAP_AFTER_BLOCK = 6;
const GAP_BEFORE_MAP = 12;
const GAP_BEFORE_ATTRIBUTION = 4;

const HEADING = "最寄りのバス停";
const STOP_LABEL = "バス停";
const WALK_LABEL = "徒歩距離";
const MAP_HEADING_GLYPHS: InlineGlyph[] = [
  { kind: "stop" satisfies MapEndpointKind },
  { kind: "place" satisfies MapEndpointKind },
];

export interface LocationSheetOptions {
  readonly fontDirectory: string;
  readonly tiles: TileSource;
  readonly resolveToilets?: PrintedToiletResolver;
}

interface Warning {
  readonly badge: string;
  readonly description: string;
}

/**
 * 紙面に置く道のりの障害。Webの欄と同じ順に、遠さ、階段、坂道を積む。
 * 遠さの警告は距離と同じ行に置くため、ここでは距離の行の部品として扱う。
 */
function warningsOf(request: LocationAccessSheetRequest): Warning[] {
  const warnings: Warning[] = [];
  if (request.hasSteps === true) {
    warnings.push({ ...STEPS_WARNING });
  }
  if (request.hasSteepSlope === true) {
    warnings.push({ ...SLOPE_WARNING });
  }
  return warnings;
}

/** 徒歩距離の行に置く警告。500mを超えるときだけ語を添える。 */
function walkWarning(
  request: LocationAccessSheetRequest,
): Warning | undefined {
  const label = WALK_WARNING_LABEL[walkAccessLevel(request.walkMeters)];
  return label === null
    ? undefined
    : { badge: label, description: `${Math.round(request.walkMeters)}m` };
}

function blockText(block: { title: string; body?: string }): string {
  return block.body === undefined
    ? block.title
    : `${block.title} ${block.body}`;
}

function warningFrame() {
  return {
    x: LOCATION_SHEET_MARGIN,
    width: CONTENT_WIDTH,
    fontSize: LOCATION_SHEET_BODY_SIZE,
  };
}

const DETOUR_LABEL = "道のり";

/**
 * 見出しと本文の行を、上から順に積む。道のりの欄は、階段か坂の警告を
 * 検出したときだけ置く。検出しなかったことは障害がないことの証明にならず、
 * その旨を書くと道が安全であるかのような保証になる。
 */
function contentBlocks(
  request: LocationAccessSheetRequest,
): Array<{ title: string; body?: string }> {
  const walk = walkWarning(request);
  const blocks: Array<{ title: string; body?: string }> = [
    { title: STOP_LABEL, body: request.stopName },
    {
      // 遠さの警告があるときは、語を囲む枠が距離の行を兼ねる。
      title: WALK_LABEL,
      ...(walk === undefined
        ? { body: `${Math.round(request.walkMeters)}m` }
        : {}),
    },
  ];
  if (warningsOf(request).length > 0) {
    blocks.push({ title: DETOUR_LABEL });
  }
  return blocks;
}

function mapHeading(request: LocationAccessSheetRequest): string {
  return `${GLYPH_PLACEHOLDER}${request.stopName} から ${GLYPH_PLACEHOLDER}${request.facilityName}`;
}

function mapAltText(
  request: LocationAccessSheetRequest,
  toilets: readonly PrintedMapToilet[] = [],
): string {
  const toiletText = describePrintedToilets(toilets);
  return `バス停 ${request.stopName} から ${request.facilityName} までの徒歩経路の地図。始点は停留所の印、終点は地点の印で示す。${toiletText ?? ""}`;
}

/** 内容の高さを測る。地図の高さは、余白からこの高さと凡例と帰属を引いた残りにする。 */
function measureBlocks(fonts: Fonts, request: LocationAccessSheetRequest) {
  const frame = warningFrame();
  let height = 0;
  for (const block of contentBlocks(request)) {
    height +=
      paragraphHeight(fonts, blockText(block), {
        width: CONTENT_WIDTH,
        fontSize: LOCATION_SHEET_BODY_SIZE,
      }) + GAP_AFTER_BLOCK;
    if (block.title === WALK_LABEL) {
      const walk = walkWarning(request);
      if (walk !== undefined) {
        height += warningHeight(fonts, walk, frame) + GAP_AFTER_BLOCK;
      }
    }
    if (block.title === DETOUR_LABEL) {
      for (const warning of warningsOf(request)) {
        height += warningHeight(fonts, warning, frame) + GAP_AFTER_BLOCK;
      }
    }
  }
  const mapHeadingHeight = paragraphHeight(fonts, mapHeading(request), {
    width: CONTENT_WIDTH,
    fontSize: LOCATION_SHEET_BODY_SIZE,
    bold: true,
    glyphs: MAP_HEADING_GLYPHS,
  });
  const attribution = paragraphHeight(fonts, PRINT_MAP_ATTRIBUTION, {
    width: CONTENT_WIDTH,
    fontSize: LOCATION_SHEET_BODY_SIZE,
  });
  return { height, mapHeadingHeight, attribution };
}

/**
 * 場所のアクセス紙面を組む。地図の画像は先に作り、組むのは同期で行う。
 * 地図を描けないときは例外にし、地図の欠けた紙面を返さない。
 */
export async function renderLocationAccessSheet(
  request: LocationAccessSheetRequest,
  options: LocationSheetOptions,
): Promise<Buffer> {
  const fonts = toFonts(loadPrintFonts(options.fontDirectory));
  const title = request.facilityName;
  const headingHeight = paragraphHeight(fonts, HEADING, {
    width: CONTENT_WIDTH,
    fontSize: LOCATION_SHEET_BODY_SIZE,
    bold: true,
  });
  const measured = measureBlocks(fonts, request);
  const titleHeight = paragraphHeight(fonts, title, {
    width: CONTENT_WIDTH,
    fontSize: HEADING_SIZE,
    bold: true,
  });
  const resolveToilets: PrintedToiletResolver =
    options.resolveToilets ?? (async () => []);
  const toilets = await resolvePrintedToilets(
    [
      { lat: request.stop.lat, lng: request.stop.lon },
      { lat: request.facility.lat, lng: request.facility.lng },
    ],
    resolveToilets,
  );
  const showLegend = toilets.length > 0;
  const legendHeight = showLegend
    ? paragraphHeight(fonts, TOILET_LEGEND, {
        width: CONTENT_WIDTH,
        fontSize: LOCATION_SHEET_BODY_SIZE,
        glyphs: TOILET_LEGEND_GLYPHS,
      })
    : 0;
  const reserved =
    titleHeight +
    GAP_AFTER_HEADING +
    headingHeight +
    measured.height +
    GAP_BEFORE_MAP +
    measured.mapHeadingHeight +
    (showLegend ? legendHeight + GAP_BEFORE_ATTRIBUTION : 0) +
    GAP_BEFORE_ATTRIBUTION +
    measured.attribution +
    GAP_AFTER_BLOCK;
  const mapHeight = Math.max(
    120,
    LOCATION_SHEET_HEIGHT - LOCATION_SHEET_MARGIN * 2 - reserved,
  );

  const mapInput = locationSheetMapInput(request, toilets);
  const pixels = mapPixelSize({
    width: CONTENT_WIDTH,
    height: mapHeight,
  });
  const viewport = mapViewport(
    [
      mapInput.start,
      mapInput.end,
      ...mapInput.path,
      ...toilets.map((toilet) => toilet.position),
    ],
    pixels,
    {
      extents: printedToiletLabelExtents(toilets, fonts.bold),
    },
  );
  const image = await renderPrintMap({
    viewport,
    path: mapInput.path,
    start: mapInput.start,
    end: mapInput.end,
    tiles: options.tiles,
    startMark: mapInput.startMark,
    endMark: mapInput.endMark,
    toilets,
    toiletNameFont: fonts.bold,
  });

  const doc = new PDFDocument({
    size: "A4",
    margin: 0,
    pdfVersion: "1.7",
    tagged: true,
    lang: "ja-JP",
    displayTitle: true,
    info: {
      Title: `${request.facilityName} までのアクセス`,
      Author: "kazaguruma-transit",
    },
  });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<void>((resolve) => doc.on("end", () => resolve()));

  const x = LOCATION_SHEET_MARGIN;
  const structure = structureApi(doc);
  const children: PDFKit.PDFStructureElement[] = [];
  const state = { y: LOCATION_SHEET_MARGIN };

  children.push(
    structure.struct("H1", {}, () => {
      state.y = paragraph(doc, fonts, title, {
        x,
        y: state.y,
        width: CONTENT_WIDTH,
        fontSize: HEADING_SIZE,
        bold: true,
      });
      state.y += GAP_AFTER_HEADING;
    }),
  );
  children.push(
    structure.struct("H2", {}, () => {
      state.y = paragraph(doc, fonts, HEADING, {
        x,
        y: state.y,
        width: CONTENT_WIDTH,
        fontSize: LOCATION_SHEET_BODY_SIZE,
        bold: true,
      });
    }),
  );

  for (const block of contentBlocks(request)) {
    children.push(
      structure.struct("P", {}, () => {
        state.y = paragraph(doc, fonts, blockText(block), {
          x,
          y: state.y,
          width: CONTENT_WIDTH,
          fontSize: LOCATION_SHEET_BODY_SIZE,
        });
        if (block.title === WALK_LABEL) {
          const walk = walkWarning(request);
          if (walk !== undefined) {
            state.y = drawWarning(doc, fonts, walk, state.y, warningFrame());
          }
        }
        if (block.title === DETOUR_LABEL) {
          for (const warning of warningsOf(request)) {
            state.y = drawWarning(
              doc,
              fonts,
              warning,
              state.y,
              warningFrame(),
            );
          }
        }
        state.y += GAP_AFTER_BLOCK;
      }),
    );
  }

  children.push(
    structure.struct("H2", {}, () => {
      state.y += GAP_BEFORE_MAP;
      state.y = paragraph(doc, fonts, mapHeading(request), {
        x,
        y: state.y,
        width: CONTENT_WIDTH,
        fontSize: LOCATION_SHEET_BODY_SIZE,
        bold: true,
        glyphs: [...MAP_HEADING_GLYPHS],
      });
    }),
  );
  children.push(
    structure.struct(
      "Figure",
      {
        alt: mapAltText(request, toilets),
        bbox: [x, state.y, x + CONTENT_WIDTH, state.y + mapHeight],
      },
      () => {
        doc.image(image, x, state.y, {
          width: CONTENT_WIDTH,
          height: mapHeight,
        });
        state.y += mapHeight + GAP_BEFORE_ATTRIBUTION;
      },
    ),
  );
  if (showLegend) {
    children.push(
      structure.struct("P", {}, () => {
        state.y = paragraph(doc, fonts, TOILET_LEGEND, {
          x,
          y: state.y,
          width: CONTENT_WIDTH,
          fontSize: LOCATION_SHEET_BODY_SIZE,
          glyphs: TOILET_LEGEND_GLYPHS,
        });
        state.y += GAP_BEFORE_ATTRIBUTION;
      }),
    );
  }
  children.push(
    structure.struct("P", {}, () => {
      paragraph(doc, fonts, PRINT_MAP_ATTRIBUTION, {
        x,
        y: state.y,
        width: CONTENT_WIDTH,
        fontSize: LOCATION_SHEET_BODY_SIZE,
      });
    }),
  );

  structure.addStructure(
    structure.struct("Document", { lang: "ja-JP" }, [
      structure.struct("Sect", {}, children),
    ]),
  );

  doc.end();
  await finished;
  return Buffer.concat(chunks);
}

/** 地図の代替テキスト。構造の検査と、地図の読み上げ名に使う。 */
export { mapAltText };

/** 紙面の地図へ渡す値。折れ線は停留所と施設の座標を両端に含む。 */
export interface LocationSheetMapInput {
  readonly start: LngLat;
  readonly end: LngLat;
  readonly path: LngLat[];
  readonly startMark: { readonly kind: "stop" };
  readonly endMark: { readonly kind: "place" };
  readonly toilets: readonly PrintedMapToilet[];
}

/** 要求から、地図に渡す両端の地点と折れ線を組み立てる。 */
export function locationSheetMapInput(
  request: LocationAccessSheetRequest,
  toilets: readonly PrintedMapToilet[] = [],
): LocationSheetMapInput {
  return {
    start: [request.stop.lon, request.stop.lat],
    end: [request.facility.lng, request.facility.lat],
    path: request.path ?? [],
    startMark: { kind: "stop" },
    endMark: { kind: "place" },
    toilets,
  };
}
