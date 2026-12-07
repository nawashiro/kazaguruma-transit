import type { NearbyStop } from "../../types/core";
import { TRANSIT_PARAMS } from "./transit-params";
import {
  getWalkNetwork,
  haversineKm,
  prepareWalkSearch,
  walkLeg,
  type PreparedWalk,
  type WalkGraph,
  type WalkRoute,
  type WalkSearchOptions,
} from "./walk-network";

const EARTH_RADIUS_KM = 6371;

export interface StopPosition {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

/** 2点間の直線距離をハバーサイン公式でキロメートル単位で返す。 */
export function calculateHaversineDistanceKm(
  firstLatitude: number,
  firstLongitude: number,
  secondLatitude: number,
  secondLongitude: number,
): number {
  const firstLatitudeRad = toRadians(firstLatitude);
  const firstLongitudeRad = toRadians(firstLongitude);
  const secondLatitudeRad = toRadians(secondLatitude);
  const secondLongitudeRad = toRadians(secondLongitude);

  const latitudeDifference = secondLatitudeRad - firstLatitudeRad;
  const longitudeDifference = secondLongitudeRad - firstLongitudeRad;

  const haversineValue =
    Math.sin(latitudeDifference / 2) * Math.sin(latitudeDifference / 2) +
    Math.cos(firstLatitudeRad) *
      Math.cos(secondLatitudeRad) *
      Math.sin(longitudeDifference / 2) *
      Math.sin(longitudeDifference / 2);

  return (
    EARTH_RADIUS_KM *
    2 *
    Math.atan2(Math.sqrt(haversineValue), Math.sqrt(1 - haversineValue))
  );
}

export interface NearbyStopSelection {
  /** 徒歩距離が半径以内の停留所。徒歩距離の近い順に並ぶ。 */
  nearby: NearbyStop[];
  /** 最も近い停留所までの徒歩距離（メートル）。接続できなければInfinity。 */
  nearestMeters: number;
}

/**
 * 指定座標から、徒歩ネットワーク上の徒歩距離が半径以内の停留所を、
 * 徒歩距離の近い順に返す。上限ちょうどの距離は含める。起点から最寄りノード
 * までの接続区間と、停留所から最寄りノードまでの接続区間を含める。
 * 距離が同じときは、階段を通らない停留所を先にする。
 */
export function selectNearbyStops(
  stops: readonly StopPosition[],
  lat: number,
  lng: number,
  radiusKm: number = TRANSIT_PARAMS.MAX_WALK_TO_STOP_METERS / 1000,
  graph: WalkGraph = getWalkNetwork(),
  walkOptions: Pick<WalkSearchOptions, "stepPenaltyKm"> = {},
): NearbyStop[] {
  return selectNearbyStopsWithNearest(
    stops,
    lat,
    lng,
    radiusKm,
    graph,
    walkOptions,
  ).nearby;
}

/**
 * 半径以内の停留所と、半径の外も含めた最寄り停留所までの徒歩距離を、1回の
 * 徒歩探索でまとめて返す。上限を超えた地点の案内に使う。
 *
 * `walkOptions`は起点から停留所までの徒歩経路の選び方で、階段の回避の強さを
 * 決める。省略時は同距離のタイブレークだけを行う。
 */
export function selectNearbyStopsWithNearest(
  stops: readonly StopPosition[],
  lat: number,
  lng: number,
  radiusKm: number,
  graph: WalkGraph,
  walkOptions: Pick<WalkSearchOptions, "stepPenaltyKm"> = {},
): NearbyStopSelection {
  const origin = { lat, lng };
  let prepared: PreparedWalk;
  try {
    prepared = prepareWalkSearch(graph, origin, walkOptions);
  } catch {
    return { nearby: [], nearestMeters: Number.POSITIVE_INFINITY };
  }
  const scored: Array<{
    stop: NearbyStop;
    walkingKm: number;
    containsSteps: boolean;
  }> = [];
  let nearestKm = Number.POSITIVE_INFINITY;
  for (const stop of stops) {
    const position = { lat: stop.lat, lng: stop.lon };
    let leg: WalkRoute | null;
    try {
      leg = walkLeg(graph, prepared, position, { path: false });
    } catch {
      // 徒歩ネットワークの外にある停留所は、候補にできないだけで探索は続ける。
      continue;
    }
    if (leg === null) {
      continue;
    }
    if (leg.distanceKm < nearestKm) {
      nearestKm = leg.distanceKm;
    }
    if (leg.distanceKm > radiusKm) {
      continue;
    }
    scored.push({
      stop: {
        id: stop.id,
        name: stop.name,
        lat: stop.lat,
        lng: stop.lon,
        distance: haversineKm(origin, position),
      },
      walkingKm: leg.distanceKm,
      containsSteps: leg.containsSteps,
    });
  }
  return {
    nearby: scored
      .sort(
        (firstStop, secondStop) =>
          firstStop.walkingKm - secondStop.walkingKm ||
          Number(firstStop.containsSteps) - Number(secondStop.containsSteps),
      )
      .map((entry) => entry.stop),
    nearestMeters: nearestKm * 1000,
  };
}
