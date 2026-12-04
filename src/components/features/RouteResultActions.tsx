"use client";

import RoutePdfExport from "./RoutePdfExport";
import RouteCalendarExport from "./RouteCalendarExport";
import type { RouteResultViewModel } from "@/lib/transit/route-result-model";
import type { RouteSearchQuery } from "@/lib/transit/route-search-query";
import type { PostWithStats } from "@/types/discussion";
import type { RouteCalendarInput } from "@/types/calendar";

interface RouteResultActionsProps {
  routeInfo: RouteResultViewModel;
  query: RouteSearchQuery;
  /** 経路直下のアドバイスから引き継いだPDF用のアドバイス。 */
  memoData?: Map<string, PostWithStats>;
}

export default function RouteResultActions({
  routeInfo,
  query,
  memoData = new Map<string, PostWithStats>(),
}: RouteResultActionsProps) {
  const walkPaths = {
    originToStop: routeInfo.originWalkPath,
    stopToDestination: routeInfo.destinationWalkPath,
  };
  const calendarProps: RouteCalendarInput = {
    originStop: {
      stopName: routeInfo.originStop.stopName,
      stop_lat: routeInfo.originStop.stop_lat,
      stop_lon: routeInfo.originStop.stop_lon,
    },
    destinationStop: {
      stopName: routeInfo.destinationStop.stopName,
      stop_lat: routeInfo.destinationStop.stop_lat,
      stop_lon: routeInfo.destinationStop.stop_lon,
    },
    routes: routeInfo.routes,
    selectedDateTime: query.time,
  };
  const pdfProps = {
    originStop: routeInfo.originStop,
    destinationStop: routeInfo.destinationStop,
    routes: routeInfo.routes,
    selectedDateTime: query.time,
    originLat: query.origin.lat,
    originLng: query.origin.lng,
    destLat: query.destination.lat,
    destLng: query.destination.lng,
    originPlace: routeInfo.originPlace,
    destinationPlace: routeInfo.destinationPlace,
    originWalkMeters: routeInfo.originWalkMeters,
    destinationWalkMeters: routeInfo.destinationWalkMeters,
    originWalkHasSteps: routeInfo.originWalkHasSteps,
    destinationWalkHasSteps: routeInfo.destinationWalkHasSteps,
    originWalkHasSteepSlope: routeInfo.originWalkHasSteepSlope,
    destinationWalkHasSteepSlope: routeInfo.destinationWalkHasSteepSlope,
  };

  return (
    <div className="flex flex-col items-start gap-4">
      <RouteCalendarExport {...calendarProps} />
      <RoutePdfExport
        {...pdfProps}
        type={routeInfo.type}
        transfers={routeInfo.transfers}
        walkPaths={walkPaths}
        memoData={memoData}
      />
    </div>
  );
}
