import type { Location } from "@/types/core";
import {
  DESTINATION_FACILITY_ID_PARAM,
  isFacilityId,
} from "@/lib/location/facility-id";
import type { OsmElementRef } from "@/lib/location/wheelchair-status";

const DESTINATION_PARAM = "destination";
const ORIGIN_PARAM = "origin";

export const DESTINATION_OSM_TYPE_PARAM = "destination_osm_type";
export const DESTINATION_OSM_ID_PARAM = "destination_osm_id";
export const ORIGIN_OSM_TYPE_PARAM = "origin_osm_type";
export const ORIGIN_OSM_ID_PARAM = "origin_osm_id";

/** 出発地に施設IDは指定できない。目的地の施設IDと同じデータセット略称を使う。 */
const ORIGIN_FACILITY_ID_PARAM = "origin_0f05_id";

const OSM_ELEMENT_TYPES: readonly OsmElementRef["type"][] = [
  "node",
  "way",
  "relation",
];

export type RouteDestinationRequest =
  | { status: "coordinates"; destination: Location }
  | { status: "facility-id"; facilityId: string }
  | { status: "osm-element"; element: OsmElementRef }
  | { status: "invalid"; message: string };

export type RouteOriginRequest =
  | { status: "coordinates"; origin: Location }
  | { status: "osm-element"; element: OsmElementRef }
  | { status: "invalid"; message: string };

const INVALID_DESTINATION_MESSAGE =
  "目的地の指定が正しくありません。座標か施設IDのどちらか一方だけを指定してください。";
const INVALID_FACILITY_ID_MESSAGE =
  "目的地の施設IDが正しくありません。入力画面から選び直してください。";
const MISSING_DESTINATION_MESSAGE =
  "検索条件が不足しているか、正しくありません。";
const INVALID_OSM_ELEMENT_MESSAGE =
  "目的地のOSM要素が正しくありません。入力画面から目的地を選び直してください。";
const INVALID_ORIGIN_MESSAGE =
  "出発地の指定が正しくありません。座標かOSM要素のどちらか一方だけを指定してください。";
const INVALID_ORIGIN_OSM_ELEMENT_MESSAGE =
  "出発地のOSM要素が正しくありません。入力画面から出発地を選び直してください。";
const MISSING_ORIGIN_MESSAGE =
  "検索条件が不足しているか、正しくありません。";
const UNSUPPORTED_ORIGIN_FACILITY_MESSAGE =
  "出発地に施設IDは指定できません。入力画面から出発地を選び直してください。";

function parseOsmElement(
  typeValues: string[],
  idValues: string[],
): OsmElementRef | null {
  if (typeValues.length !== 1 || idValues.length !== 1) {
    return null;
  }
  const type = typeValues[0];
  if (!(OSM_ELEMENT_TYPES as readonly string[]).includes(type)) {
    return null;
  }
  if (!/^\d+$/u.test(idValues[0])) {
    return null;
  }
  const id = Number(idValues[0]);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return null;
  }
  return { type: type as OsmElementRef["type"], id };
}

function parseCoordinates(value: string): Location | null {
  const parts = value.split(",");
  if (parts.length !== 2 || parts.some((part) => part.trim() === "")) {
    return null;
  }

  const lat = Number(parts[0]);
  const lng = Number(parts[1]);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }
  return { lat, lng };
}

function findCoordinates(values: string[]): Location | null {
  for (const value of values) {
    const parsed = parseCoordinates(value);
    if (parsed !== null) {
      return parsed;
    }
  }
  return null;
}

function usesOsmElement(typeValues: string[], idValues: string[]): boolean {
  return typeValues.length > 0 || idValues.length > 0;
}

/**
 * 結果URLの目的地指定を、座標・施設ID・OSM要素のどれか一つとして読む。
 * 空値や併記も含め、二つの形式のパラメーターが現れた時点で条件不正にする。
 */
export function parseRouteDestinationRequest(
  searchParams: URLSearchParams,
): RouteDestinationRequest {
  const coordinateValues = searchParams.getAll(DESTINATION_PARAM);
  const facilityValues = searchParams.getAll(DESTINATION_FACILITY_ID_PARAM);
  const osmTypeValues = searchParams.getAll(DESTINATION_OSM_TYPE_PARAM);
  const osmIdValues = searchParams.getAll(DESTINATION_OSM_ID_PARAM);
  const hasOsmElement = usesOsmElement(osmTypeValues, osmIdValues);
  const destinationForms =
    (coordinateValues.length > 0 ? 1 : 0) +
    (facilityValues.length > 0 ? 1 : 0) +
    (hasOsmElement ? 1 : 0);

  if (destinationForms > 1) {
    return { status: "invalid", message: INVALID_DESTINATION_MESSAGE };
  }
  if (hasOsmElement) {
    const element = parseOsmElement(osmTypeValues, osmIdValues);
    return element === null
      ? { status: "invalid", message: INVALID_OSM_ELEMENT_MESSAGE }
      : { status: "osm-element", element };
  }
  if (facilityValues.length > 0) {
    if (facilityValues.length !== 1 || !isFacilityId(facilityValues[0])) {
      return { status: "invalid", message: INVALID_FACILITY_ID_MESSAGE };
    }
    return { status: "facility-id", facilityId: facilityValues[0] };
  }
  if (coordinateValues.length === 0) {
    return { status: "invalid", message: MISSING_DESTINATION_MESSAGE };
  }

  const destination = findCoordinates(coordinateValues);
  return destination === null
    ? { status: "invalid", message: INVALID_DESTINATION_MESSAGE }
    : { status: "coordinates", destination };
}

/**
 * 結果URLの出発地指定を、座標かOSM要素のどれか一つとして読む。
 * 同じ形式の重複、空値、施設IDも条件不正にする。
 */
export function parseRouteOriginRequest(
  searchParams: URLSearchParams,
): RouteOriginRequest {
  const coordinateValues = searchParams.getAll(ORIGIN_PARAM);
  const osmTypeValues = searchParams.getAll(ORIGIN_OSM_TYPE_PARAM);
  const osmIdValues = searchParams.getAll(ORIGIN_OSM_ID_PARAM);
  const facilityValues = searchParams.getAll(ORIGIN_FACILITY_ID_PARAM);
  const hasOsmElement = usesOsmElement(osmTypeValues, osmIdValues);

  if (facilityValues.length > 0) {
    return { status: "invalid", message: UNSUPPORTED_ORIGIN_FACILITY_MESSAGE };
  }
  if (coordinateValues.length > 0 && hasOsmElement) {
    return { status: "invalid", message: INVALID_ORIGIN_MESSAGE };
  }
  if (hasOsmElement) {
    const element = parseOsmElement(osmTypeValues, osmIdValues);
    return element === null
      ? { status: "invalid", message: INVALID_ORIGIN_OSM_ELEMENT_MESSAGE }
      : { status: "osm-element", element };
  }
  if (coordinateValues.length === 0) {
    return { status: "invalid", message: MISSING_ORIGIN_MESSAGE };
  }
  if (coordinateValues.length !== 1) {
    return { status: "invalid", message: INVALID_ORIGIN_MESSAGE };
  }

  const origin = parseCoordinates(coordinateValues[0]);
  return origin === null
    ? { status: "invalid", message: INVALID_ORIGIN_MESSAGE }
    : { status: "coordinates", origin };
}
