/**
 * 場所のアクセス紙面の要求。`/api/pdf/location-access`が受け取り、欄に表示した
 * 値と徒歩経路の折れ線だけを紙面へ渡す。
 */

import type { LngLat } from "./map-projection";

export interface LocationAccessSheetRequest {
  /** 施設の表示名。 */
  facilityName: string;
  /** 最寄りのバス停の名前。 */
  stopName: string;
  /** 施設から停留所までの徒歩距離（メートル）。 */
  walkMeters: number;
  hasSteps: boolean;
  hasSteepSlope: boolean;
  /** 停留所の座標。 */
  stop: { lat: number; lon: number };
  /** 施設の座標。 */
  facility: { lat: number; lng: number };
  /** 停留所から施設までの徒歩経路。道の上の座標だけを並べる。 */
  path?: LngLat[];
}

export type LocationAccessSheetParseResult =
  | { status: "valid"; request: LocationAccessSheetRequest }
  | { status: "invalid"; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isCoordinate(value: unknown): boolean {
  return (
    isRecord(value) &&
    isFiniteNumber(value.lat) &&
    isFiniteNumber(value.lng ?? value.lon)
  );
}

function readPath(value: unknown): LngLat[] | null {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    return null;
  }
  const path: LngLat[] = [];
  for (const point of value) {
    if (
      !Array.isArray(point) ||
      point.length !== 2 ||
      !isFiniteNumber(point[0]) ||
      !isFiniteNumber(point[1])
    ) {
      return null;
    }
    path.push([point[0], point[1]]);
  }
  return path;
}

/**
 * 要求を検証する。名前、徒歩距離、両地点の座標が欠ける要求は受け付けない。
 * 折れ線は任意とし、要素が数値の組でないときは要求ごと拒否する。
 */
export function parseLocationAccessSheetRequest(
  value: unknown,
): LocationAccessSheetParseResult {
  if (!isRecord(value)) {
    return { status: "invalid", message: "要求の形式が不正です" };
  }
  if (!isNonEmptyString(value.facilityName)) {
    return { status: "invalid", message: "施設名がありません" };
  }
  if (!isNonEmptyString(value.stopName)) {
    return { status: "invalid", message: "バス停の名前がありません" };
  }
  if (!isFiniteNumber(value.walkMeters) || value.walkMeters < 0) {
    return { status: "invalid", message: "徒歩距離が不正です" };
  }
  if (!isCoordinate(value.stop)) {
    return { status: "invalid", message: "バス停の座標がありません" };
  }
  if (!isCoordinate(value.facility)) {
    return { status: "invalid", message: "施設の座標がありません" };
  }
  const path = readPath(value.path);
  if (path === null) {
    return { status: "invalid", message: "徒歩経路の形が不正です" };
  }
  const stop = value.stop as Record<string, unknown>;
  const facility = value.facility as Record<string, unknown>;

  return {
    status: "valid",
    request: {
      facilityName: value.facilityName,
      stopName: value.stopName,
      walkMeters: value.walkMeters,
      hasSteps: value.hasSteps === true,
      hasSteepSlope: value.hasSteepSlope === true,
      stop: {
        lat: stop.lat as number,
        lon: (stop.lon ?? stop.lng) as number,
      },
      facility: {
        lat: facility.lat as number,
        lng: (facility.lng ?? facility.lon) as number,
      },
      ...(path.length === 0 ? {} : { path }),
    },
  };
}
