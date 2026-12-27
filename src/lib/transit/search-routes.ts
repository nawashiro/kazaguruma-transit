import "server-only";
import { checkRateLimit, getClientIp } from "@/lib/api/rate-limit";
import { TransitService } from "./transit-service";
import {
  INVALID_SEARCH_CONDITIONS_MESSAGE,
  parseRouteSearchParamsWithPlaces,
  type RouteSearchQuery,
} from "./route-search-query";
import {
  parseRouteDestinationRequest,
  parseRouteOriginRequest,
  type RouteDestinationRequest,
  type RouteOriginRequest,
} from "./route-place-request";
import { resolveDestinationFacility } from "@/lib/location/destination-facility-resolver";
import { resolveOsmPlace } from "@/lib/location/osm-place-resolver";
import { findFacilityByOsmElement } from "@/lib/location/facility-osm-lookup";
import { createRouteResultViewModel, type RouteResultData, type RouteResultViewModel } from "./route-result-model";
import {
  directWalkSuggestion,
  type DirectWalkSuggestion,
} from "./direct-walk";
import { resolveRoutePlace } from "./route-place-resolver";
import type { RouteDestinationFacility } from "@/types/route-facility";
import type { Location } from "@/types/core";
import type { OsmElementRef } from "@/lib/location/wheelchair-status";
import { logger } from "@/utils/logger";

export type RouteSearchResult =
  | { status: "limited" }
  | { status: "error"; message: string }
  | {
      status: "success";
      query: RouteSearchQuery;
      routeInfo: RouteResultViewModel;
      facility?: RouteDestinationFacility;
      /** OSM要素の目的地から施設データを引けなかったときに描く欄。 */
      osmDestination?: {
        name: string;
        wheelchair?: "yes" | "limited" | "no";
      };
      /** OSM要素で指定した目的地の要素。 */
      osmElement?: OsmElementRef;
    };

type ResolvedOrigin =
  | { status: "resolved"; point: Location; name?: string }
  | { status: "error"; message: string };

type ResolvedDestination =
  | {
      status: "resolved";
      point: Location;
      name?: string;
      facility?: RouteDestinationFacility;
      osmDestination?: {
        name: string;
        wheelchair?: "yes" | "limited" | "no";
      };
      osmElement?: OsmElementRef;
    }
  | { status: "error"; message: string };

const FACILITY_NOT_FOUND_MESSAGE =
  "目的地の施設が見つかりません。入力画面から目的地を選び直してください。";
const FACILITY_DATA_ERROR_MESSAGE =
  "施設データの読み込みに失敗しました。時間をおいて再度お試しください。";
const FACILITY_INVALID_DATA_MESSAGE =
  "施設データの形式が不正です。時間をおいて再度お試しください。";
const OSM_DESTINATION_NOT_FOUND_MESSAGE =
  "目的地の施設が見つかりません。入力画面から目的地を選び直してください。";
const OSM_DESTINATION_DATA_ERROR_MESSAGE =
  "地点索引の読み込みに失敗しました。時間をおいて再度お試しください。";
const OSM_ORIGIN_NOT_FOUND_MESSAGE =
  "出発地が見つかりません。入力画面から出発地を選び直してください。";
const OSM_ORIGIN_DATA_ERROR_MESSAGE =
  "出発地の地点索引の読み込みに失敗しました。時間をおいて再度お試しください。";

function resolveOriginRequest(request: RouteOriginRequest): ResolvedOrigin {
  if (request.status === "invalid") {
    return { status: "error", message: request.message };
  }
  if (request.status === "coordinates") {
    return { status: "resolved", point: request.origin };
  }
  const resolved = resolveOsmPlace(request.element);
  if (resolved.status !== "success") {
    return {
      status: "error",
      message:
        resolved.status === "not-found"
          ? OSM_ORIGIN_NOT_FOUND_MESSAGE
          : OSM_ORIGIN_DATA_ERROR_MESSAGE,
    };
  }
  return {
    status: "resolved",
    point: { lat: resolved.lat, lng: resolved.lng },
    name: resolved.name,
  };
}

function resolveDestinationRequest(
  request: RouteDestinationRequest,
): ResolvedDestination {
  if (request.status === "invalid") {
    return { status: "error", message: request.message };
  }
  if (request.status === "osm-element") {
    const resolved = resolveOsmPlace(request.element);
    if (resolved.status !== "success") {
      return {
        status: "error",
        message:
          resolved.status === "not-found"
            ? OSM_DESTINATION_NOT_FOUND_MESSAGE
            : OSM_DESTINATION_DATA_ERROR_MESSAGE,
      };
    }
    const point = { lat: resolved.lat, lng: resolved.lng };
    const matched = findFacilityByOsmElement(request.element);
    if (matched !== null) {
      return {
        status: "resolved",
        point,
        name: matched.name,
        facility: matched,
        osmElement: request.element,
      };
    }
    return {
      status: "resolved",
      point,
      name: resolved.name,
      osmDestination: {
        name: resolved.name,
        ...(resolved.wheelchair === undefined
          ? {}
          : { wheelchair: resolved.wheelchair }),
      },
      osmElement: request.element,
    };
  }
  if (request.status === "facility-id") {
    const resolved = resolveDestinationFacility(request.facilityId);
    if (resolved.status !== "success") {
      return {
        status: "error",
        message:
          resolved.status === "not-found"
            ? FACILITY_NOT_FOUND_MESSAGE
            : resolved.status === "data-load-error"
              ? FACILITY_DATA_ERROR_MESSAGE
              : FACILITY_INVALID_DATA_MESSAGE,
      };
    }
    const { facility } = resolved;
    return {
      status: "resolved",
      point: { lat: facility.lat, lng: facility.lng },
      name: facility.name,
      facility,
    };
  }
  return { status: "resolved", point: request.destination };
}

/**
 * 徒歩の提案は経路があるときだけ出す。経路なしと停留所まで遠すぎる検索では
 * 直徒歩を測っていても提案にしない。
 */
function directWalkPartOf(
  data: RouteResultData | undefined,
): { directWalkSuggestion?: DirectWalkSuggestion } {
  if (data?.journeys[0] === undefined) return {};
  if (data.directWalkMeters === undefined) return {};
  const suggestion = directWalkSuggestion({
    walkMeters: data.directWalkMeters,
    transitMinutes: data.journeys[0].duration,
  });
  return suggestion === null ? {} : { directWalkSuggestion: suggestion };
}

export async function searchRoutes(
  searchParams: URLSearchParams,
  headers: Pick<Headers, "get">,
): Promise<RouteSearchResult> {
  const limit = await checkRateLimit(getClientIp(headers));
  if (!limit.allowed) return { status: "limited" };

  return searchRoutesCore(searchParams);
}

export async function searchRoutesCore(
  searchParams: URLSearchParams,
): Promise<RouteSearchResult> {
  const resolvedOrigin = resolveOriginRequest(
    parseRouteOriginRequest(searchParams),
  );
  if (resolvedOrigin.status === "error") {
    return { status: "error", message: resolvedOrigin.message };
  }

  const resolvedDestination = resolveDestinationRequest(
    parseRouteDestinationRequest(searchParams),
  );
  if (resolvedDestination.status === "error") {
    return { status: "error", message: resolvedDestination.message };
  }

  const parsed = parseRouteSearchParamsWithPlaces(searchParams, {
    origin: resolvedOrigin.point,
    destination: resolvedDestination.point,
  });
  if (!parsed.isValid) {
    return { status: "error", message: INVALID_SEARCH_CONDITIONS_MESSAGE };
  }

  try {
    const response = await TransitService.getInstance().process({ type: "route", ...parsed.query });
    if (!response.success) throw new Error(response.error || "経路検索失敗");
    return {
      status: "success",
      query: parsed.query,
      routeInfo: {
        ...createRouteResultViewModel(
          response.data as RouteResultData | undefined,
          parsed.query.origin,
          parsed.query.destination,
        ),
        ...directWalkPartOf(response.data as RouteResultData | undefined),
        originPlace: resolveRoutePlace(
          "origin",
          parsed.query.origin,
          resolvedOrigin.name,
          resolvedOrigin.name !== undefined,
        ),
        destinationPlace: resolveRoutePlace(
          "destination",
          parsed.query.destination,
          resolvedDestination.name,
          resolvedDestination.facility === undefined &&
            resolvedDestination.name !== undefined,
        ),
      },
      ...(resolvedDestination.facility === undefined
        ? {}
        : { facility: resolvedDestination.facility }),
      ...(resolvedDestination.osmDestination === undefined
        ? {}
        : { osmDestination: resolvedDestination.osmDestination }),
      ...(resolvedDestination.osmElement === undefined
        ? {}
        : { osmElement: resolvedDestination.osmElement }),
    };
  } catch (error) {
    logger.error("サーバー経路検索エラー:", error);
    return { status: "error", message: "経路検索に失敗しました。時間をおいて再度お試しください。" };
  }
}
