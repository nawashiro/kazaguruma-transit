/**
 * 経路検索の結果を、MCPツールの出力契約へ写す。
 * ウェブ版の結果ページが出す情報を、同じ規則で組み立てる。
 */
import type { RouteResultViewModel } from "@/lib/transit/route-result-model";
import type { RouteSearchQuery } from "@/lib/transit/route-search-query";
import type { RouteNearbyToilets } from "@/lib/location/nearby-toilets";
import { buildRouteToiletDirectory } from "@/lib/location/route-toilet-groups";
import type { RouteDestinationFacility } from "@/types/route-facility";
import type { OsmElementRef } from "@/lib/location/wheelchair-status";
import { getWheelchairStatus } from "@/lib/location/wheelchair-status";
import {
  WALK_WARNING_LABEL,
  walkAccessLevel,
} from "@/lib/transit/walk-access-level";
import type { BusStopAdviceOutput } from "./tools/discussions";
import type { RouteOutput } from "./schemas";

export interface RouteOutputInput {
  routeInfo: RouteResultViewModel;
  query: RouteSearchQuery;
  url: string;
  nearbyToilets?: RouteNearbyToilets;
  facility?: RouteDestinationFacility;
  osmDestination?: { name: string; wheelchair?: "yes" | "limited" | "no" };
  osmElement?: OsmElementRef;
  stopAdvice?: BusStopAdviceOutput;
}

/** 乗車・乗換・降車の停留所名を、空文字を除いて乗降順に重複なく並べる。 */
export function stopsOf(
  routeInfo: Pick<RouteResultViewModel, "originStop" | "destinationStop" | "routes">,
): string[] {
  const names = [
    routeInfo.originStop.stopName,
    ...(routeInfo.routes[0]?.transfers ?? []).map(
      (transfer) => transfer.transferStop.stopName,
    ),
    routeInfo.destinationStop.stopName,
  ];
  return [...new Set(names.filter((name) => name.length > 0))];
}

function walkWarning(meters: number | undefined): string | undefined {
  if (meters === undefined) return undefined;
  return WALK_WARNING_LABEL[walkAccessLevel(meters)] ?? undefined;
}

function toWalkInfo(meters: number | undefined, hasSteps: boolean | undefined, hasSteepSlope: boolean | undefined) {
  return {
    ...(meters === undefined ? {} : { meters }),
    ...(hasSteps === undefined ? {} : { hasSteps }),
    ...(hasSteepSlope === undefined ? {} : { hasSteepSlope }),
    ...(walkWarning(meters) === undefined ? {} : { warning: walkWarning(meters) }),
  };
}

function toJourneys(routeInfo: RouteResultViewModel): RouteOutput["journeys"] {
  const first = routeInfo.routes[0];
  if (first === undefined) return [];

  const legs: RouteOutput["journeys"][number]["legs"] = [];
  let lastArrival = first.arrivalTime;
  const transfer = first.transfers?.[0];
  legs.push({
    fromStop: routeInfo.originStop.stopName,
    toStop: transfer?.transferStop.stopName ?? routeInfo.destinationStop.stopName,
    routeName: first.routeName,
    routeShortName: first.routeShortName,
    routeLongName: first.routeLongName,
    ...(first.departureTime === undefined ? {} : { departureTime: first.departureTime }),
    ...(first.arrivalTime === undefined ? {} : { arrivalTime: first.arrivalTime }),
  });
  if (transfer !== undefined) {
    const next = transfer.nextRoute;
    lastArrival = next.arrivalTime ?? lastArrival;
    legs.push({
      fromStop: transfer.transferStop.stopName,
      toStop: routeInfo.destinationStop.stopName,
      routeName: next.routeName,
      routeShortName: next.routeShortName,
      routeLongName: next.routeLongName,
      ...(next.departureTime === undefined ? {} : { departureTime: next.departureTime }),
      ...(next.arrivalTime === undefined ? {} : { arrivalTime: next.arrivalTime }),
    });
  }

  return [
    {
      ...(first.departureTime === undefined ? {} : { departureTime: first.departureTime }),
      ...(lastArrival === undefined ? {} : { arrivalTime: lastArrival }),
      ...(routeInfo.durationMinutes === undefined
        ? {}
        : { durationMinutes: routeInfo.durationMinutes }),
      transfers: routeInfo.transfers,
      legs,
    },
  ];
}

function toToilets(
  routeInfo: RouteResultViewModel,
  query: RouteSearchQuery,
  nearbyToilets: RouteNearbyToilets | undefined,
): RouteOutput["toilets"] {
  if (nearbyToilets === undefined) return [];
  const directory = buildRouteToiletDirectory(
    routeInfo,
    query.origin,
    query.destination,
    nearbyToilets,
  );
  return directory.groups.map((group) => ({
    name: group.name,
    toilets: group.toilets,
  }));
}

function toDestinationWheelchair(
  input: RouteOutputInput,
): RouteOutput["destinationWheelchair"] {
  if (input.facility !== undefined) {
    const status = getWheelchairStatus(
      input.facility.wheelchair ?? undefined,
      input.facility.osmElement,
    );
    return {
      name: input.facility.name,
      facilityId: input.facility.id,
      state: status.state,
      description: status.description,
      referenceUrl: status.referenceUrl,
    };
  }
  if (input.osmDestination !== undefined && input.osmElement !== undefined) {
    const status = getWheelchairStatus(
      input.osmDestination.wheelchair,
      input.osmElement,
    );
    return {
      name: input.osmDestination.name,
      state: status.state,
      description: status.description,
      referenceUrl: status.referenceUrl,
    };
  }
  return undefined;
}

export function mapRouteResultToOutput(input: RouteOutputInput): RouteOutput {
  const { routeInfo, query, url } = input;
  const directWalk =
    routeInfo.directWalkMeters !== undefined ||
    routeInfo.directWalkHasSteps !== undefined ||
    routeInfo.directWalkHasSteepSlope !== undefined ||
    routeInfo.directWalkSuggestion !== undefined
      ? {
          ...(routeInfo.directWalkMeters === undefined
            ? {}
            : { meters: routeInfo.directWalkMeters }),
          ...(routeInfo.directWalkHasSteps === undefined
            ? {}
            : { hasSteps: routeInfo.directWalkHasSteps }),
          ...(routeInfo.directWalkHasSteepSlope === undefined
            ? {}
            : { hasSteepSlope: routeInfo.directWalkHasSteepSlope }),
          ...(routeInfo.directWalkSuggestion === undefined
            ? {}
            : { suggestion: routeInfo.directWalkSuggestion }),
        }
      : undefined;
  const destinationWheelchair = toDestinationWheelchair(input);
  const stopAdvice =
    routeInfo.type === "none" ? undefined : input.stopAdvice;

  return {
    url,
    time: {
      requested: query.time,
      timeZone: "Asia/Tokyo",
      isDeparture: query.isDeparture,
      prioritizeSpeed: query.prioritizeSpeed,
    },
    origin: {
      label: routeInfo.originPlace?.label ?? routeInfo.originStop.stopName,
      ...(routeInfo.originPlace?.address === undefined
        ? {}
        : { address: routeInfo.originPlace.address }),
    },
    destination: {
      label:
        routeInfo.destinationPlace?.label ?? routeInfo.destinationStop.stopName,
      ...(routeInfo.destinationPlace?.address === undefined
        ? {}
        : { address: routeInfo.destinationPlace.address }),
    },
    hasRoute: routeInfo.hasRoute,
    type: routeInfo.type,
    transfers: routeInfo.transfers,
    ...(routeInfo.message === undefined ? {} : { message: routeInfo.message }),
    ...(routeInfo.blockedBy === undefined
      ? {}
      : { blockedBy: routeInfo.blockedBy }),
    journeys: toJourneys(routeInfo),
    walking: {
      origin: toWalkInfo(
        routeInfo.originWalkMeters,
        routeInfo.originWalkHasSteps,
        routeInfo.originWalkHasSteepSlope,
      ),
      destination: toWalkInfo(
        routeInfo.destinationWalkMeters,
        routeInfo.destinationWalkHasSteps,
        routeInfo.destinationWalkHasSteepSlope,
      ),
      ...(directWalk === undefined ? {} : { direct: directWalk }),
    },
    toilets: toToilets(routeInfo, query, input.nearbyToilets),
    ...(destinationWheelchair === undefined
      ? {}
      : { destinationWheelchair }),
    ...(stopAdvice === undefined ? {} : { stopAdvice }),
  };
}
