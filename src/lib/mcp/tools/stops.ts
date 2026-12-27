import { TransitService } from "@/lib/transit/transit-service";
import { normalizeRouteTime } from "../route-input";

export interface ListBusRoutesOutput {
  routes: Array<{ route: string; stops: string[] }>;
}

export interface SearchStopsArgs {
  name?: string;
  near?: { lat: number; lng: number };
  radiusKm?: number;
}

export interface SearchStopsOutput {
  stops: Array<{
    id: string;
    name: string;
    lat: number;
    lng: number;
    distanceKm?: number;
  }>;
}

export interface GetTimetableArgs {
  stopId: string;
  time?: string;
}

export interface GetTimetableOutput {
  stopId: string;
  date: string;
  timeZone: "Asia/Tokyo";
  timetable: Array<{
    departureTime: string;
    arrivalTime: string;
    routeId: string;
    routeName: string;
    routeShortName: string;
    routeLongName: string;
    headsign?: string;
    directionId?: number;
  }>;
}

const EMPTY_STOP_ID_MESSAGE = "停留所IDが空です。";
const MISSING_SEARCH_CONDITION_MESSAGE =
  "検索条件がありません。nameまたはnearを指定してください。";
const INVALID_RADIUS_MESSAGE = "半径は0より大きい数で指定してください。";
const INVALID_COORDS_MESSAGE = "nearの座標が正しくありません。";
const TIMETABLE_FAILED_MESSAGE = "時刻表を取得できませんでした。";
const SEARCH_FAILED_MESSAGE = "停留所を検索できませんでした。";

function isCoordinateInRange(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export async function runListBusRoutes(): Promise<ListBusRoutesOutput> {
  const routes = await TransitService.getInstance().getAllRoutesWithStops();
  return { routes };
}

export async function runSearchStops(
  args: SearchStopsArgs,
): Promise<SearchStopsOutput> {
  const service = TransitService.getInstance();
  if (args.near !== undefined) {
    if (!isCoordinateInRange(args.near.lat, args.near.lng)) {
      throw new Error(INVALID_COORDS_MESSAGE);
    }
    const radius = args.radiusKm ?? 1;
    if (!Number.isFinite(radius) || radius <= 0) {
      throw new Error(INVALID_RADIUS_MESSAGE);
    }
    const response = await service.process({
      type: "stop",
      location: { lat: args.near.lat, lng: args.near.lng },
      radius,
    });
    if (!response.success) {
      throw new Error(response.error || SEARCH_FAILED_MESSAGE);
    }
    const stops = (response.data as { stops?: Array<{ id: string; name: string; lat: number; lng: number; distance?: number }> } | undefined)?.stops ?? [];
    return {
      stops: stops.map((stop) => ({
        id: stop.id,
        name: stop.name,
        lat: stop.lat,
        lng: stop.lng,
        ...(stop.distance === undefined ? {} : { distanceKm: stop.distance }),
      })),
    };
  }
  const name = args.name?.trim();
  if (name === undefined || name.length === 0) {
    throw new Error(MISSING_SEARCH_CONDITION_MESSAGE);
  }
  const response = await service.process({ type: "stop", name });
  if (!response.success) {
    throw new Error(response.error || SEARCH_FAILED_MESSAGE);
  }
  const stops = (response.data as { stops?: Array<{ id: string; name: string; lat: number; lng: number; distance?: number }> } | undefined)?.stops ?? [];
  return {
    stops: stops.map((stop) => ({
      id: stop.id,
      name: stop.name,
      lat: stop.lat,
      lng: stop.lng,
      ...(stop.distance === undefined ? {} : { distanceKm: stop.distance }),
    })),
  };
}

export async function runGetTimetable(
  args: GetTimetableArgs,
): Promise<GetTimetableOutput> {
  const stopId = args.stopId.trim();
  if (stopId.length === 0) {
    throw new Error(EMPTY_STOP_ID_MESSAGE);
  }
  const normalized = normalizeRouteTime(args.time);
  if (normalized.status === "error") {
    throw new Error(normalized.message);
  }
  const time = normalized.time;
  const date = time.slice(0, 10);
  const service = TransitService.getInstance();
  const response = await service.process({
    type: "timetable",
    stopId,
    time,
  });
  if (!response.success) {
    throw new Error(response.error || TIMETABLE_FAILED_MESSAGE);
  }
  const timetable =
    (response.data as { timetable?: Array<{
      departureTime: string;
      arrivalTime: string;
      routeId: string;
      routeName: string;
      routeShortName: string;
      routeLongName: string;
      routeColor?: string;
      routeTextColor?: string;
      headsign?: string;
      directionId?: number;
    }> } | undefined)?.timetable ?? [];
  return {
    stopId,
    date,
    timeZone: "Asia/Tokyo",
    timetable: timetable.map((entry) => ({
      departureTime: entry.departureTime,
      arrivalTime: entry.arrivalTime,
      routeId: entry.routeId,
      routeName: entry.routeName,
      routeShortName: entry.routeShortName,
      routeLongName: entry.routeLongName,
      ...(entry.headsign === undefined ? {} : { headsign: entry.headsign }),
      ...(entry.directionId === undefined
        ? {}
        : { directionId: entry.directionId }),
    })),
  };
}
