import { getWalkAccessIndex, type WalkAccessStop } from "@/lib/transit/stop-access";
import { walkAccessLevel } from "@/lib/transit/walk-access-level";
import {
  getWalkNetwork,
  prepareWalkSearch,
  walkLeg,
  type LngLat,
  type WalkGraph,
} from "@/lib/transit/walk-network";
import type { LocationWithArea } from "@/lib/location/location-page-data";

/** 停留所の座標。SQLiteの列名に合わせて経度を`lon`で持つ。 */
export type AccessStop = {
  id: string;
  name: string;
  lat: number;
  lon: number;
};

export interface LocationAccess {
  stop: { id: string; name: string; lat: number; lng: number };
  /** 施設の座標。徒歩経路のリンクと紙面の地図に使う。 */
  facility: { lat: number; lng: number };
  /** 施設から停留所までの徒歩距離（メートル）。 */
  walkMeters: number;
  /** 停留所から施設までの道のりが階段を通るか。 */
  hasSteps: boolean;
  /** 停留所から施設までの道のりが勾配8%超の坂を通るか。 */
  hasSteepSlope: boolean;
  /** 停留所から施設までの徒歩経路。道の上の座標だけを並べる。 */
  path: LngLat[];
}

export interface LocationAccessOptions {
  /** 停留所の一覧。省略時はSQLiteから読む。 */
  stops?: readonly AccessStop[];
  graph?: WalkGraph;
}

async function readStops(): Promise<AccessStop[]> {
  const { prisma } = await import("@/lib/db/prisma");
  const rows = await prisma.stop.findMany({
    select: { id: true, name: true, lat: true, lon: true },
  });
  return rows;
}

function toAccessStops(stops: readonly AccessStop[]): WalkAccessStop[] {
  return stops.map((stop) => ({ id: stop.id, lat: stop.lat, lon: stop.lon }));
}

/**
 * 施設の最寄りの停留所を、徒歩ネットワーク上の距離で選び、停留所から施設までの
 * 道のりを測る。停留所を読めないとき、徒歩ネットワークへ接続できないとき、
 * 最も近い停留所が上限（750メートル）を超えるときは`null`を返す。欄を隠すだけで、
 * 場所のほかの情報は表示させる。
 */
export async function loadLocationAccess(
  location: Pick<LocationWithArea, "lat" | "lng">,
  options: LocationAccessOptions = {},
): Promise<LocationAccess | null> {
  let stops: AccessStop[];
  try {
    stops = options.stops === undefined ? await readStops() : [...options.stops];
  } catch {
    return null;
  }
  if (stops.length === 0) {
    return null;
  }

  try {
    const graph = options.graph ?? getWalkNetwork();
    const nearest = getWalkAccessIndex(
      toAccessStops(stops),
      graph,
    ).measure(location.lat, location.lng);
    if (nearest === null) {
      return null;
    }
    if (walkAccessLevel(nearest.meters) === "tooFar") {
      return null;
    }
    const stop = stops.find((candidate) => candidate.id === nearest.stopId);
    if (stop === undefined) {
      return null;
    }

    const leg = walkLeg(
      graph,
      prepareWalkSearch(graph, { lat: stop.lat, lng: stop.lon }),
      { lat: location.lat, lng: location.lng },
    );
    return {
      stop: { id: stop.id, name: stop.name, lat: stop.lat, lng: stop.lon },
      facility: { lat: location.lat, lng: location.lng },
      walkMeters: Math.round(nearest.meters),
      hasSteps: leg?.containsSteps ?? false,
      hasSteepSlope: leg?.containsSteepSlope ?? false,
      path: leg?.path ?? [],
    };
  } catch {
    return null;
  }
}
