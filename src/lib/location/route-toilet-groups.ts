import type {
  RouteDisplayStop,
  RouteResultViewModel,
} from "@/lib/transit/route-result-model";
import {
  formatRoutePlaceCoordinates,
  ROUTE_PLACE_ROLE_LABEL,
  type RoutePlaceRole,
} from "@/lib/transit/route-place-display";
import type { NearbyToilet, RouteNearbyToilets } from "./nearby-toilets";

export interface RouteToiletGroup {
  id: string;
  name: string;
  heading: string;
  ruby: boolean;
  toilets: NearbyToilet[];
}

export interface RouteToiletDirectory {
  groups: RouteToiletGroup[];
  originLink?: string;
  stopLinks: Record<string, string>;
  destinationLink?: string;
}

export type RouteToiletInfo = Pick<
  RouteResultViewModel,
  | "type"
  | "originStop"
  | "destinationStop"
  | "routes"
  | "originPlace"
  | "destinationPlace"
>;

function collectStops(
  routeInfo: RouteToiletInfo,
): Array<{ id: string; name: string }> {
  const stops = new Map<string, string>();
  const add = (stop: RouteDisplayStop): void => {
    if (stop.stopId.length === 0 || stop.stopId === "unknown") {
      return;
    }
    if (!stops.has(stop.stopId)) {
      stops.set(stop.stopId, stop.stopName);
    }
  };

  add(routeInfo.originStop);
  for (const route of routeInfo.routes) {
    for (const transfer of route.transfers ?? []) {
      if (
        transfer.transferStop.stopId.length === 0 ||
        transfer.transferStop.stopId === "unknown"
      ) {
        continue;
      }
      if (!stops.has(transfer.transferStop.stopId)) {
        stops.set(transfer.transferStop.stopId, transfer.transferStop.stopName);
      }
    }
    add(routeInfo.destinationStop);
  }
  return [...stops.entries()].map(([id, name]) => ({ id, name }));
}

function nearbyHeading(
  label: string,
  role: RoutePlaceRole,
  point: { lat: number; lng: number },
): string {
  const coordinates = formatRoutePlaceCoordinates(point.lat, point.lng);
  return label === coordinates
    ? `${ROUTE_PLACE_ROLE_LABEL[role]}の近く`
    : `${label}の近く`;
}

/**
 * 経路結果のトイレを、バス停と目的地の場所ごとにまとめる。
 * タイムラインの目次リンクと、下のトイレ一覧の見出しで同じIDを使う。
 */
export function buildRouteToiletDirectory(
  routeInfo: RouteToiletInfo,
  origin: { lat: number; lng: number },
  destination: { lat: number; lng: number },
  nearbyToilets: RouteNearbyToilets | undefined,
): RouteToiletDirectory {
  if (routeInfo.type === "none" || nearbyToilets === undefined) {
    return { groups: [], stopLinks: {} };
  }

  const groups: RouteToiletGroup[] = [];
  const stopLinks: Record<string, string> = {};
  let originLink: string | undefined;

  if (nearbyToilets.origin.length > 0) {
    const label =
      routeInfo.originPlace?.label ??
      formatRoutePlaceCoordinates(origin.lat, origin.lng);
    const id = "route-toilet-origin";
    groups.push({
      id,
      name: label,
      heading: nearbyHeading(label, "origin", origin),
      ruby:
        routeInfo.originPlace !== undefined &&
        !routeInfo.originPlace.labelFromLocationIndex,
      toilets: nearbyToilets.origin,
    });
    originLink = id;
  }

  let stopIndex = 0;
  for (const stop of collectStops(routeInfo)) {
    const toilets = nearbyToilets.byStopId[stop.id] ?? [];
    if (toilets.length === 0) {
      continue;
    }
    const id = `route-toilet-stop-${stopIndex}`;
    stopIndex += 1;
    groups.push({
      id,
      name: stop.name,
      heading: `${stop.name}の近く`,
      ruby: true,
      toilets,
    });
    stopLinks[stop.id] = id;
  }

  if (nearbyToilets.destination.length > 0) {
    const label =
      routeInfo.destinationPlace?.label ??
      formatRoutePlaceCoordinates(destination.lat, destination.lng);
    const id = "route-toilet-destination";
    groups.push({
      id,
      name: label,
      heading: nearbyHeading(label, "destination", destination),
      ruby:
        routeInfo.destinationPlace !== undefined &&
        !routeInfo.destinationPlace.labelFromLocationIndex,
      toilets: nearbyToilets.destination,
    });
    return {
      groups,
      stopLinks,
      ...(originLink === undefined ? {} : { originLink }),
      destinationLink: id,
    };
  }

  return {
    groups,
    stopLinks,
    ...(originLink === undefined ? {} : { originLink }),
  };
}
