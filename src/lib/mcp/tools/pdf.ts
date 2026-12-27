/**
 * 経路の紙面と場所のアクセス紙面をPDFとして生成し、MCPの埋め込みリソースとして返す。
 * 紙面の内容はウェブ版のPDFと同じものを作る。
 */
import { appConfig } from "@/lib/config/app-config";
import {
  loadLocationPageData,
  type LocationWithArea,
} from "@/lib/location/location-page-data";
import { resolveLocationDetail } from "@/lib/location/location-detail-resolver";
import {
  loadLocationAccess,
  type LocationAccess,
} from "@/lib/location/location-access";
import { resolveNearbyToilets } from "@/lib/location/nearby-toilets";
import { renderRouteSheet } from "@/lib/pdf/route-sheet";
import { renderLocationAccessSheet } from "@/lib/pdf/location-sheet";
import { createTileFetcher } from "@/lib/pdf/map-tiles";
import type { TileSource } from "@/lib/pdf/map-image";
import {
  PRINT_MAP_TIMEOUT_MS,
  resolvePrintTileDirectory,
} from "@/lib/pdf/tile-paths";
import { resolvePrintFontDirectory } from "@/lib/pdf/font-paths";
import { parseLocationAccessSheetRequest } from "@/lib/pdf/location-access-request";
import { buildRoutePdfRequest } from "@/lib/pdf/request-builder";
import type { PostWithStats } from "@/types/discussion";
import { buildPlaceDetailUrl, buildRoutePageUrl } from "../web-url";
import { searchRouteForTool, type SearchRouteArgs, type RouteSearchSuccess } from "./route";

export interface PdfResourceContent {
  type: "text";
  text: string;
}

export interface PdfEmbeddedResource {
  type: "resource";
  resource: {
    uri: string;
    mimeType: "application/pdf";
    blob: string;
  };
}

export interface PdfToolOutput {
  content: Array<PdfResourceContent | PdfEmbeddedResource>;
  url: string;
}

export interface GenerateRoutePdfArgs extends SearchRouteArgs {
  withMap?: boolean;
}

export interface GenerateLocationAccessPdfArgs {
  id: string;
}

export interface PdfPlaceResolution {
  id: string;
  name: string;
  lat: number;
  lng: number;
  access: LocationAccess | null;
}

type PdfMemo = Map<string, PostWithStats>;

export interface PdfToolDependencies {
  appUrl: string;
  searchRouteResult: (args: SearchRouteArgs) => Promise<RouteSearchSuccess>;
  memoData: (stops: string[]) => Promise<PdfMemo | null>;
  resolvePlace: (id: string) => Promise<PdfPlaceResolution | null>;
  renderRouteSheet: typeof renderRouteSheet;
  renderLocationAccessSheet: typeof renderLocationAccessSheet;
  createTiles: () => TileSource;
  fontDirectory: string;
  mapTimeoutMs: number;
}

const NO_ROUTE_MESSAGE =
  "経路が見つからないため、経路のPDFを生成できませんでした。";
const MAP_FAILURE_MESSAGE =
  "地図を描画できなかったため、PDFを生成できませんでした。時間をおいて再度お試しください。";
const GENERATION_FAILURE_MESSAGE =
  "PDF生成に失敗しました。時間をおいて再度お試しください。";
const PLACE_NOT_FOUND_MESSAGE = "指定された場所が見つかりませんでした。";
const NO_ACCESS_MESSAGE =
  "最寄りの停留所が見つからないため、アクセス紙面を生成できませんでした。";

async function withTimeout<T>(work: Promise<T>, milliseconds: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error("map-timeout")), milliseconds);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

function resource(
  uri: string,
  pdf: Buffer,
): PdfEmbeddedResource {
  return {
    type: "resource",
    resource: {
      uri,
      mimeType: "application/pdf",
      blob: pdf.toString("base64"),
    },
  };
}

function stopsOf(result: RouteSearchSuccess): string[] {
  const names = [
    result.routeInfo.originStop.stopName,
    ...(result.routeInfo.routes[0]?.transfers ?? []).map(
      (transfer) => transfer.transferStop.stopName,
    ),
    result.routeInfo.destinationStop.stopName,
  ];
  return [...new Set(names.filter((name) => name.length > 0))];
}

export async function runGenerateRoutePdf(
  deps: PdfToolDependencies,
  args: GenerateRoutePdfArgs,
): Promise<PdfToolOutput> {
  const result = await deps.searchRouteResult(args);
  if (result.routeInfo.type === "none") {
    throw new Error(NO_ROUTE_MESSAGE);
  }
  const withMap = args.withMap ?? true;
  const memo = await deps.memoData(stopsOf(result)).catch(() => null);
  const request = buildRoutePdfRequest({
    originStop: result.routeInfo.originStop,
    destinationStop: result.routeInfo.destinationStop,
    routes: result.routeInfo.routes,
    type: result.routeInfo.type,
    transfers: result.routeInfo.transfers,
    originLat: result.query.origin.lat,
    originLng: result.query.origin.lng,
    destLat: result.query.destination.lat,
    destLng: result.query.destination.lng,
    selectedDateTime: result.query.time,
    walkPaths: {
      ...(result.routeInfo.originWalkPath === undefined
        ? {}
        : { originToStop: result.routeInfo.originWalkPath }),
      ...(result.routeInfo.destinationWalkPath === undefined
        ? {}
        : { stopToDestination: result.routeInfo.destinationWalkPath }),
    },
    ...(memo === null ? {} : { memoData: memo }),
    ...(result.routeInfo.originPlace === undefined
      ? {}
      : { originPlace: result.routeInfo.originPlace }),
    ...(result.routeInfo.destinationPlace === undefined
      ? {}
      : { destinationPlace: result.routeInfo.destinationPlace }),
    ...(result.routeInfo.originWalkMeters === undefined
      ? {}
      : { originWalkMeters: result.routeInfo.originWalkMeters }),
    ...(result.routeInfo.destinationWalkMeters === undefined
      ? {}
      : { destinationWalkMeters: result.routeInfo.destinationWalkMeters }),
    ...(result.routeInfo.originWalkHasSteps === undefined
      ? {}
      : { originWalkHasSteps: result.routeInfo.originWalkHasSteps }),
    ...(result.routeInfo.destinationWalkHasSteps === undefined
      ? {}
      : { destinationWalkHasSteps: result.routeInfo.destinationWalkHasSteps }),
    ...(result.routeInfo.originWalkHasSteepSlope === undefined
      ? {}
      : { originWalkHasSteepSlope: result.routeInfo.originWalkHasSteepSlope }),
    ...(result.routeInfo.destinationWalkHasSteepSlope === undefined
      ? {}
      : {
          destinationWalkHasSteepSlope:
            result.routeInfo.destinationWalkHasSteepSlope,
        }),
  });
  let pdf: Buffer;
  try {
    pdf = await withTimeout(
      deps.renderRouteSheet(request, {
        fontDirectory: deps.fontDirectory,
        tiles: deps.createTiles(),
        withMap,
        resolveToilets: resolveNearbyToilets,
      }),
      deps.mapTimeoutMs,
    );
  } catch {
    throw new Error(withMap ? MAP_FAILURE_MESSAGE : GENERATION_FAILURE_MESSAGE);
  }
  const url = buildRoutePageUrl(deps.appUrl, result.query);
  const summary = [
    `経路の紙面PDFを生成しました。`,
    `出発地: ${result.routeInfo.originPlace?.label ?? result.routeInfo.originStop.stopName}`,
    `目的地: ${result.routeInfo.destinationPlace?.label ?? result.routeInfo.destinationStop.stopName}`,
    `乗車停留所: ${result.routeInfo.originStop.stopName}`,
    `降車停留所: ${result.routeInfo.destinationStop.stopName}`,
    `日時: ${result.query.time}（日本時間）`,
    withMap ? "地図あり" : "地図なし",
    `ウェブ版の結果ページ: ${url}`,
    "埋め込みリソースのPDFを保存して利用してください。",
  ].join("\n");
  return {
    content: [
      { type: "text", text: summary },
      resource(`kazaguruma://pdf/route/${Date.now()}`, pdf),
    ],
    url,
  };
}

export async function runGenerateLocationAccessPdf(
  deps: PdfToolDependencies,
  args: GenerateLocationAccessPdfArgs,
): Promise<PdfToolOutput> {
  const place = await deps.resolvePlace(args.id);
  if (place === null) {
    throw new Error(PLACE_NOT_FOUND_MESSAGE);
  }
  if (place.access === null) {
    throw new Error(NO_ACCESS_MESSAGE);
  }
  const access = place.access;
  const parsed = parseLocationAccessSheetRequest({
    facilityName: place.name,
    stopName: access.stop.name,
    walkMeters: access.walkMeters,
    hasSteps: access.hasSteps,
    hasSteepSlope: access.hasSteepSlope,
    stop: { lat: access.stop.lat, lon: access.stop.lng },
    facility: access.facility,
    path: access.path,
  });
  if (parsed.status === "invalid") {
    throw new Error(GENERATION_FAILURE_MESSAGE);
  }
  let pdf: Buffer;
  try {
    pdf = await withTimeout(
      deps.renderLocationAccessSheet(parsed.request, {
        fontDirectory: deps.fontDirectory,
        tiles: deps.createTiles(),
        resolveToilets: resolveNearbyToilets,
      }),
      deps.mapTimeoutMs,
    );
  } catch {
    throw new Error(MAP_FAILURE_MESSAGE);
  }
  const url = buildPlaceDetailUrl(deps.appUrl, place.id);
  const summary = [
    "場所のアクセス紙面PDFを生成しました。",
    `場所: ${place.name}`,
    `最寄りの停留所: ${access.stop.name}`,
    `徒歩距離: 約${access.walkMeters}m`,
    `ウェブ版の場所詳細: ${url}`,
    "埋め込みリソースのPDFを保存して利用してください。",
  ].join("\n");
  return {
    content: [
      { type: "text", text: summary },
      resource(`kazaguruma://pdf/location/${encodeURIComponent(place.id)}`, pdf),
    ],
    url,
  };
}

function resolvePlaceById(id: string): Promise<PdfPlaceResolution | null> {
  const data = loadLocationPageData();
  const resolved = resolveLocationDetail(id, data);
  if (resolved.status !== "success") {
    if (resolved.status === "data-load-error") {
      throw new Error("場所データを読み込めませんでした。時間をおいてお試しください。");
    }
    return Promise.resolve(null);
  }
  const location: LocationWithArea = resolved.location;
  return loadLocationAccess(location).then((access) => ({
    id: location.id,
    name: location.name,
    lat: location.lat,
    lng: location.lng,
    access,
  }));
}

export function createPdfToolDependencies(): PdfToolDependencies {
  return {
    appUrl: appConfig.appUrl,
    searchRouteResult: searchRouteForTool,
    memoData: async () => null,
    resolvePlace: resolvePlaceById,
    renderRouteSheet,
    renderLocationAccessSheet,
    createTiles: () =>
      createTileFetcher({
        cacheDirectory: resolvePrintTileDirectory(),
        fetch: (uri, init) => fetch(uri, init),
      }),
    fontDirectory: resolvePrintFontDirectory(),
    mapTimeoutMs: PRINT_MAP_TIMEOUT_MS,
  };
}
