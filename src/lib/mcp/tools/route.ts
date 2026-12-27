import { appConfig } from "@/lib/config/app-config";
import { searchRoutesCore } from "@/lib/transit/search-routes";
import { resolveRouteNearbyToilets } from "@/lib/location/nearby-toilets";
import { getGeocodeSearcher } from "@/lib/location/geocode-searcher";
import { resolveDestinationFacility } from "@/lib/location/destination-facility-resolver";
import {
  DESTINATION_OSM_ID_PARAM,
  DESTINATION_OSM_TYPE_PARAM,
  ORIGIN_OSM_ID_PARAM,
  ORIGIN_OSM_TYPE_PARAM,
} from "@/lib/transit/route-place-request";
import { DESTINATION_FACILITY_ID_PARAM } from "@/lib/location/facility-id";
import type { Location } from "@/types/core";
import {
  normalizeRouteTime,
  parseRoutePlaceInput,
  type RoutePlaceInput,
} from "../route-input";
import { buildRoutePageUrl } from "../web-url";
import { mapRouteResultToOutput, stopsOf } from "../route-output";
import type { RouteOutput } from "../schemas";
import type {
  BusStopAdviceArgs,
  BusStopAdviceOutput,
} from "./discussions";

export interface SearchRouteArgs {
  origin: {
    name?: string;
    facilityId?: string;
    osmElement?: { type?: string; id?: number };
    coordinates?: { lat?: number; lng?: number };
  };
  destination: {
    name?: string;
    facilityId?: string;
    osmElement?: { type?: string; id?: number };
    coordinates?: { lat?: number; lng?: number };
  };
  time?: string;
  isDeparture?: boolean;
  prioritizeSpeed?: boolean;
}

type ResolvedPlace =
  | { kind: "coordinates"; point: Location }
  | { kind: "facility-id"; facilityId: string }
  | { kind: "osm-element"; element: { type: "node" | "way" | "relation"; id: number } };

const PLACE_NOT_FOUND_MESSAGE = "地点の候補が見つかりませんでした。住所や名前を変えて試してください。";
const FACILITY_NOT_FOUND_MESSAGE = "指定された施設IDの場所が見つかりませんでした。";
const FACILITY_DATA_ERROR_MESSAGE = "場所データを読み込めませんでした。時間をおいてお試しください。";
const GEOCODE_UNAVAILABLE_MESSAGE = "地点索引を読み込めませんでした。時間をおいてお試しください。";

function resolveName(name: string): ResolvedPlace {
  const searcher = getGeocodeSearcher();
  if (searcher === null) {
    throw new Error(GEOCODE_UNAVAILABLE_MESSAGE);
  }
  const candidate = searcher.search(name)[0];
  if (candidate === undefined) {
    throw new Error(PLACE_NOT_FOUND_MESSAGE);
  }
  if (candidate.osmElement !== undefined) {
    return { kind: "osm-element", element: candidate.osmElement };
  }
  return { kind: "coordinates", point: { lat: candidate.lat, lng: candidate.lng } };
}

function resolveFacilityInput(facilityId: string): ResolvedPlace {
  const resolved = resolveDestinationFacility(facilityId);
  if (resolved.status === "success") {
    return {
      kind: "coordinates",
      point: { lat: resolved.facility.lat, lng: resolved.facility.lng },
    };
  }
  if (resolved.status === "not-found") {
    throw new Error(FACILITY_NOT_FOUND_MESSAGE);
  }
  throw new Error(FACILITY_DATA_ERROR_MESSAGE);
}

function resolvePlace(input: RoutePlaceInput, role: "origin" | "destination"): ResolvedPlace {
  switch (input.kind) {
    case "coordinates":
      return { kind: "coordinates", point: { lat: input.lat, lng: input.lng } };
    case "facility-id":
      return role === "destination"
        ? { kind: "facility-id", facilityId: input.facilityId }
        : resolveFacilityInput(input.facilityId);
    case "osm-element":
      return { kind: "osm-element", element: input.element };
    case "name":
      return resolveName(input.name);
  }
}

function appendPlace(
  params: URLSearchParams,
  role: "origin" | "destination",
  place: ResolvedPlace,
): void {
  const coordinateParam = role;
  const osmTypeParam = role === "origin" ? ORIGIN_OSM_TYPE_PARAM : DESTINATION_OSM_TYPE_PARAM;
  const osmIdParam = role === "origin" ? ORIGIN_OSM_ID_PARAM : DESTINATION_OSM_ID_PARAM;
  if (place.kind === "coordinates") {
    params.set(coordinateParam, `${place.point.lat},${place.point.lng}`);
  } else if (place.kind === "facility-id") {
    params.set(DESTINATION_FACILITY_ID_PARAM, place.facilityId);
  } else {
    params.set(osmTypeParam, place.element.type);
    params.set(osmIdParam, String(place.element.id));
  }
}

export type RouteSearchSuccess = Extract<
  Awaited<ReturnType<typeof searchRoutesCore>>,
  { status: "success" }
>;

/** MCPの入力から既存の検索条件を組み立て、レート制限を数えずに検索する。 */
export async function searchRouteForTool(
  args: SearchRouteArgs,
): Promise<RouteSearchSuccess> {
  const originInput = parseRoutePlaceInput(args.origin);
  if (originInput.status === "error") {
    throw new Error(`出発地: ${originInput.message}`);
  }
  const destinationInput = parseRoutePlaceInput(args.destination);
  if (destinationInput.status === "error") {
    throw new Error(`目的地: ${destinationInput.message}`);
  }
  const time = normalizeRouteTime(args.time);
  if (time.status === "error") {
    throw new Error(time.message);
  }

  const origin = resolvePlace(originInput.input, "origin");
  const destination = resolvePlace(destinationInput.input, "destination");
  const isDeparture = args.isDeparture ?? true;
  const prioritizeSpeed = args.prioritizeSpeed ?? false;

  const params = new URLSearchParams();
  appendPlace(params, "origin", origin);
  appendPlace(params, "destination", destination);
  params.set("time", time.time);
  params.set("isDeparture", String(isDeparture));
  params.set("prioritizeSpeed", String(prioritizeSpeed));

  const result = await searchRoutesCore(params);
  if (result.status === "error") {
    throw new Error(result.message);
  }
  if (result.status !== "success") {
    throw new Error("経路検索を実行できませんでした。");
  }
  return result;
}

export interface RouteToolDependencies {
  getBusStopAdvice: (args: BusStopAdviceArgs) => Promise<BusStopAdviceOutput>;
}

export async function runSearchRoute(
  args: SearchRouteArgs,
  deps: RouteToolDependencies,
): Promise<RouteOutput> {
  const result = await searchRouteForTool(args);
  const hasRoute = result.routeInfo.type !== "none";

  const nearbyToilets = hasRoute
    ? await resolveRouteNearbyToilets(
        result.routeInfo,
        result.query.origin,
        result.query.destination,
      )
    : undefined;
  const stopAdvice = hasRoute
    ? await deps
        .getBusStopAdvice({ stops: stopsOf(result.routeInfo) })
        .catch(() => undefined)
    : undefined;

  return mapRouteResultToOutput({
    routeInfo: result.routeInfo,
    query: result.query,
    url: buildRoutePageUrl(appConfig.appUrl, result.query),
    ...(nearbyToilets === undefined ? {} : { nearbyToilets }),
    ...(stopAdvice === undefined ? {} : { stopAdvice }),
    ...(result.facility === undefined ? {} : { facility: result.facility }),
    ...(result.osmDestination === undefined
      ? {}
      : { osmDestination: result.osmDestination }),
    ...(result.osmElement === undefined ? {} : { osmElement: result.osmElement }),
  });
}
