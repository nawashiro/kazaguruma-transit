/**
 * MCPの経路検索入力を、既存の経路検索が使う条件へ変換する。
 * 日時は日本時間（Asia/Tokyo）の壁時計文字列`YYYY-MM-DDTHH:mm`へ正規化する。
 */
import { isFacilityId } from "@/lib/location/facility-id";
import type { OsmElementRef } from "@/lib/location/wheelchair-status";

export interface RouteCoordinatesInput {
  lat: number;
  lng: number;
}

export interface RoutePlaceInputArgs {
  name?: string;
  facilityId?: string;
  osmElement?: { type?: string; id?: number };
  coordinates?: { lat?: number; lng?: number };
}

export type RoutePlaceInput =
  | { kind: "coordinates"; lat: number; lng: number }
  | { kind: "facility-id"; facilityId: string }
  | { kind: "osm-element"; element: OsmElementRef }
  | { kind: "name"; name: string };

export type RoutePlaceParseResult =
  | { status: "ok"; input: RoutePlaceInput }
  | { status: "error"; message: string };

export type RouteTimeResult =
  | { status: "ok"; time: string }
  | { status: "error"; message: string };

const LOCAL_DATE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

function pad2(value: number): string {
  return value.toString().padStart(2, "0");
}

function isValidWallClockParts(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): boolean {
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute
  );
}

function formatJst(date: Date): string {
  const shifted = new Date(date.getTime() + JST_OFFSET_MS);
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(
    shifted.getUTCDate(),
  )}T${pad2(shifted.getUTCHours())}:${pad2(shifted.getUTCMinutes())}`;
}

/**
 * `YYYY-MM-DDTHH:mm`は日本時間の壁時計として扱う。オフセット付きのISO 8601は
 * 指定された瞬間をAsia/Tokyoの壁時計へ直す。省略時は`now`の日本時間を使う。
 */
export function normalizeRouteTime(
  value: string | undefined,
  now: Date = new Date(),
): RouteTimeResult {
  if (value === undefined) {
    return { status: "ok", time: formatJst(now) };
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return { status: "error", message: "日時が空です。" };
  }

  const local = LOCAL_DATE_TIME_PATTERN.exec(trimmed);
  if (local !== null) {
    const [, year, month, day, hour, minute] = local.map(Number);
    if (!isValidWallClockParts(year, month, day, hour, minute)) {
      return { status: "error", message: "日時が正しくありません。" };
    }
    return { status: "ok", time: trimmed };
  }

  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      return { status: "error", message: "日時が正しくありません。" };
    }
    return { status: "ok", time: formatJst(parsed) };
  }

  return { status: "error", message: "日時が正しくありません。" };
}

const OSM_ELEMENT_TYPES: readonly OsmElementRef["type"][] = [
  "node",
  "way",
  "relation",
];

function parseCoordinates(value: unknown): RoutePlaceParseResult {
  if (typeof value !== "object" || value === null) {
    return { status: "error", message: "座標の指定が正しくありません。" };
  }
  const record = value as Record<string, unknown>;
  const lat = record.lat;
  const lng = record.lng;
  if (
    typeof lat !== "number" ||
    typeof lng !== "number" ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return { status: "error", message: "座標の指定が正しくありません。" };
  }
  return { status: "ok", input: { kind: "coordinates", lat, lng } };
}

function parseOsmElement(value: unknown): RoutePlaceParseResult {
  if (typeof value !== "object" || value === null) {
    return { status: "error", message: "OSM要素の指定が正しくありません。" };
  }
  const record = value as Record<string, unknown>;
  const type = record.type;
  const id = record.id;
  if (
    typeof type !== "string" ||
    !(OSM_ELEMENT_TYPES as readonly string[]).includes(type) ||
    typeof id !== "number" ||
    !Number.isSafeInteger(id) ||
    id <= 0
  ) {
    return { status: "error", message: "OSM要素の指定が正しくありません。" };
  }
  return {
    status: "ok",
    input: { kind: "osm-element", element: { type: type as OsmElementRef["type"], id } },
  };
}

/**
 * 地点を座標・施設ID・OSM要素・場所名のどれか一つとして読む。二つ以上の
 * 形式を同時に指定されたら、どれを使うか決められないためエラーにする。
 */
export function parseRoutePlaceInput(
  args: RoutePlaceInputArgs,
): RoutePlaceParseResult {
  const forms: RoutePlaceParseResult[] = [];
  if (args.coordinates !== undefined) {
    forms.push(parseCoordinates(args.coordinates));
  }
  if (args.facilityId !== undefined) {
    forms.push(
      isFacilityId(args.facilityId)
        ? { status: "ok", input: { kind: "facility-id", facilityId: args.facilityId } }
        : { status: "error", message: "施設IDの指定が正しくありません。" },
    );
  }
  if (args.osmElement !== undefined) {
    forms.push(parseOsmElement(args.osmElement));
  }
  if (args.name !== undefined) {
    const name = args.name.trim();
    forms.push(
      name.length > 0
        ? { status: "ok", input: { kind: "name", name } }
        : { status: "error", message: "場所名が空です。" },
    );
  }
  if (forms.length === 0) {
    return { status: "error", message: "地点の指定がありません。" };
  }
  if (forms.length > 1) {
    return {
      status: "error",
      message: "地点は座標・施設ID・OSM要素・場所名のどれか一つで指定してください。",
    };
  }
  return forms[0];
}
