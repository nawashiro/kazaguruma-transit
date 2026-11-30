import "server-only";
import { checkRateLimit, getClientIp } from "@/lib/api/rate-limit";
import { TransitService } from "./transit-service";
import {
  INVALID_SEARCH_CONDITIONS_MESSAGE,
  parseRouteSearchParamsWithDestination,
  type RouteSearchQuery,
} from "./route-search-query";
import { parseRouteDestinationRequest } from "./route-destination-request";
import { resolveDestinationFacility } from "@/lib/location/destination-facility-resolver";
import { resolveOsmDestination } from "@/lib/location/osm-destination-resolver";
import { findFacilityByOsmElement } from "@/lib/location/facility-osm-lookup";
import { createRouteResultViewModel, type RouteResultData, type RouteResultViewModel } from "./route-result-model";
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

export async function searchRoutes(
  searchParams: URLSearchParams,
  headers: Pick<Headers, "get">,
): Promise<RouteSearchResult> {
  const limit = await checkRateLimit(getClientIp(headers));
  if (!limit.allowed) return { status: "limited" };

  const request = parseRouteDestinationRequest(searchParams);
  if (request.status === "invalid") {
    return { status: "error", message: request.message };
  }

  let destination: Location;
  let facility: RouteDestinationFacility | undefined;
  let osmDestination:
    | { name: string; wheelchair?: "yes" | "limited" | "no" }
    | undefined;
  let osmElement: OsmElementRef | undefined;
  if (request.status === "osm-element") {
    const resolved = resolveOsmDestination(request.element);
    if (resolved.status !== "success") {
      return {
        status: "error",
        message:
          resolved.status === "not-found"
            ? OSM_DESTINATION_NOT_FOUND_MESSAGE
            : OSM_DESTINATION_DATA_ERROR_MESSAGE,
      };
    }
    destination = { lat: resolved.lat, lng: resolved.lng };
    osmElement = request.element;
    const matched = findFacilityByOsmElement(request.element);
    if (matched === null) {
      osmDestination = {
        name: resolved.name,
        ...(resolved.wheelchair === undefined
          ? {}
          : { wheelchair: resolved.wheelchair }),
      };
    } else {
      facility = matched;
    }
  } else if (request.status === "facility-id") {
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
    facility = resolved.facility;
    destination = { lat: facility.lat, lng: facility.lng };
  } else {
    destination = request.destination;
  }

  const parsed = parseRouteSearchParamsWithDestination(
    searchParams,
    destination,
  );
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
        ...createRouteResultViewModel(response.data as RouteResultData | undefined, parsed.query.origin, parsed.query.destination),
        originPlace: resolveRoutePlace("origin", parsed.query.origin),
        destinationPlace: resolveRoutePlace(
          "destination",
          parsed.query.destination,
          facility?.name ?? osmDestination?.name,
        ),
      },
      ...(facility === undefined ? {} : { facility }),
      ...(osmDestination === undefined ? {} : { osmDestination }),
      ...(osmElement === undefined ? {} : { osmElement }),
    };
  } catch (error) {
    logger.error("サーバー経路検索エラー:", error);
    return { status: "error", message: "経路検索に失敗しました。時間をおいて再度お試しください。" };
  }
}
