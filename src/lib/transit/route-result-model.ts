import type { Journey, Location, NearbyStop } from "@/types/core";
import type { RoutePlaceDisplay } from "./route-place-display";

export interface RouteDetailInfo {
  routeId: string;
  routeName: string;
  routeShortName: string;
  routeLongName: string;
  routeColor: string;
  routeTextColor: string;
  departureTime?: string;
  arrivalTime?: string;
  transfers?: {
    transferStop: {
      stopId: string;
      stopName: string;
      stopLat: number;
      stopLon: number;
    };
    nextRoute: RouteDetailInfo;
  }[];
}

export interface RouteDisplayStop {
  stopId: string;
  stopName: string;
  /** 利用者地点からの直線距離（キロメートル）。 */
  distance: number;
  stop_lat?: number;
  stop_lon?: number;
  lat?: number;
  lng?: number;
  /** 徒歩ネットワーク上の徒歩時間（分）。分かるときだけ入る。 */
  walkingTimeMinutes?: number;
}

/**
 * 停留所までの徒歩距離が上限を超え、経路を検索できなかった地点。
 * `limitMeters`は検索に使った優先条件の上限で、案内文の距離に使う。
 */
export interface RouteBlockedBy {
  field: "origin" | "destination";
  meters: number;
  limitMeters: number;
}

export interface RouteResultViewModel {
  hasRoute: boolean;
  routes: RouteDetailInfo[];
  type: "direct" | "transfer" | "none";
  transfers: number;
  message?: string;
  originStop: RouteDisplayStop;
  destinationStop: RouteDisplayStop;
  /** 出発地の地点行の表記。地点索引を読めないときは持たない。 */
  originPlace?: RoutePlaceDisplay;
  /** 目的地の地点行の表記。地点索引を読めないときは持たない。 */
  destinationPlace?: RoutePlaceDisplay;
  /** 出発地から乗車停留所までの徒歩経路。[経度, 緯度] の配列。 */
  originWalkPath?: Array<[number, number]>;
  /** 降車停留所から目的地までの徒歩経路。[経度, 緯度] の配列。 */
  destinationWalkPath?: Array<[number, number]>;
  /** 出発地から乗車停留所までの徒歩距離（メートル）。 */
  originWalkMeters?: number;
  /** 降車停留所から目的地までの徒歩距離（メートル）。 */
  destinationWalkMeters?: number;
  /** 出発地から乗車停留所までの徒歩経路が階段を通るか。 */
  originWalkHasSteps?: boolean;
  /** 降車停留所から目的地までの徒歩経路が階段を通るか。 */
  destinationWalkHasSteps?: boolean;
  /** 出発地から乗車停留所までの徒歩経路が勾配8%超の坂を通るか。 */
  originWalkHasSteepSlope?: boolean;
  /** 降車停留所から目的地までの徒歩経路が勾配8%超の坂を通るか。 */
  destinationWalkHasSteepSlope?: boolean;
  /** 停留所まで遠すぎて経路を検索できなかった地点。 */
  blockedBy?: RouteBlockedBy;
  /** 出発地から目的地まで直接歩く距離（メートル）。測れないときは持たない。 */
  directWalkMeters?: number;
  /** 出発地から目的地までの直徒歩が階段を通るか。 */
  directWalkHasSteps?: boolean;
  /** 出発地から目的地までの直徒歩が勾配8%超の坂を通るか。 */
  directWalkHasSteepSlope?: boolean;
  /** 出発地から目的地までの所要時間（分）。待ち時間を含む。経路がないときは持たない。 */
  durationMinutes?: number;
  /** 徒歩で直接向かう提案。表示しないときは持たない。 */
  directWalkSuggestion?: { walkMinutes: number; walkMeters: number };
}

export interface RouteResultData {
  journeys: Journey[];
  stops: NearbyStop[];
  message?: string;
  originWalkMeters?: number;
  destinationWalkMeters?: number;
  originWalkHasSteps?: boolean;
  destinationWalkHasSteps?: boolean;
  originWalkHasSteepSlope?: boolean;
  destinationWalkHasSteepSlope?: boolean;
  blockedBy?: RouteBlockedBy;
  directWalkMeters?: number;
  directWalkHasSteps?: boolean;
  directWalkHasSteepSlope?: boolean;
}

function findStop(stops: NearbyStop[], name: string): NearbyStop | undefined {
  return stops.find((stop) => stop.name === name);
}

function createRouteDetails(journey: Journey): RouteDetailInfo[] {
  if (!journey.segments?.length) {
    const routeName = journey.route || "不明";
    return [
      {
        routeId: "route-1",
        routeName,
        routeShortName: routeName,
        routeLongName: journey.route || "",
        routeColor: journey.color || "#000000",
        routeTextColor: journey.textColor || "#FFFFFF",
        departureTime: journey.departure,
        arrivalTime: journey.arrival,
      },
    ];
  }

  const firstSegment = journey.segments[0];
  const firstRoute: RouteDetailInfo = {
    routeId: "route-1",
    routeName: firstSegment.route,
    routeShortName: firstSegment.route,
    routeLongName: firstSegment.route,
    routeColor: firstSegment.color || "#000000",
    routeTextColor: firstSegment.textColor || "#FFFFFF",
    departureTime: firstSegment.departure,
    arrivalTime: firstSegment.arrival,
  };

  const secondSegment = journey.segments[1];
  if (journey.transferInfo && secondSegment) {
    firstRoute.transfers = [
      {
        transferStop: {
          stopId: "transfer-stop",
          stopName: journey.transferInfo.stop,
          stopLat: journey.transferInfo.location.lat,
          stopLon: journey.transferInfo.location.lng,
        },
        nextRoute: {
          routeId: "route-2",
          routeName: secondSegment.route,
          routeShortName: secondSegment.route,
          routeLongName: secondSegment.route,
          routeColor: secondSegment.color || "#000000",
          routeTextColor: secondSegment.textColor || "#FFFFFF",
          departureTime: secondSegment.departure,
          arrivalTime: secondSegment.arrival,
        },
      },
    ];
  }

  return [firstRoute];
}

export function createRouteResultViewModel(
  data: RouteResultData | undefined,
  origin: Location,
  destination: Location,
): RouteResultViewModel {
  const journey = data?.journeys[0];
  if (!journey) {
    return {
      hasRoute: false,
      routes: [],
      type: "none",
      transfers: 0,
      message: data?.message || "経路が見つかりませんでした",
      originStop: { stopId: "unknown", stopName: "最寄りバス停", distance: 0 },
      destinationStop: {
        stopId: "unknown",
        stopName: "目的地最寄りバス停",
        distance: 0,
      },
      ...(data?.originWalkHasSteps === undefined
        ? {}
        : { originWalkHasSteps: data.originWalkHasSteps }),
      ...(data?.destinationWalkHasSteps === undefined
        ? {}
        : { destinationWalkHasSteps: data.destinationWalkHasSteps }),
      ...(data?.originWalkHasSteepSlope === undefined
        ? {}
        : { originWalkHasSteepSlope: data.originWalkHasSteepSlope }),
      ...(data?.destinationWalkHasSteepSlope === undefined
        ? {}
        : {
            destinationWalkHasSteepSlope: data.destinationWalkHasSteepSlope,
          }),
      ...(data?.blockedBy === undefined ? {} : { blockedBy: data.blockedBy }),
      ...(data?.directWalkMeters === undefined
        ? {}
        : { directWalkMeters: data.directWalkMeters }),
      ...(data?.directWalkHasSteps === undefined
        ? {}
        : { directWalkHasSteps: data.directWalkHasSteps }),
      ...(data?.directWalkHasSteepSlope === undefined
        ? {}
        : { directWalkHasSteepSlope: data.directWalkHasSteepSlope }),
    };
  }

  const originStopInfo = findStop(data?.stops ?? [], journey.from);
  const destinationStopInfo = findStop(data?.stops ?? [], journey.to);

  return {
    hasRoute: true,
    routes: createRouteDetails(journey),
    ...(journey.duration === undefined
      ? {}
      : { durationMinutes: journey.duration }),
    type: journey.transfers > 0 ? "transfer" : "direct",
    transfers: journey.transfers || 0,
    message: data?.message,
    originWalkPath: journey.originWalkPath,
    destinationWalkPath: journey.destinationWalkPath,
    ...(data?.originWalkMeters === undefined
      ? {}
      : { originWalkMeters: data.originWalkMeters }),
    ...(data?.destinationWalkMeters === undefined
      ? {}
      : { destinationWalkMeters: data.destinationWalkMeters }),
    ...(data?.originWalkHasSteps === undefined
      ? {}
      : { originWalkHasSteps: data.originWalkHasSteps }),
    ...(data?.destinationWalkHasSteps === undefined
      ? {}
      : { destinationWalkHasSteps: data.destinationWalkHasSteps }),
    ...(data?.originWalkHasSteepSlope === undefined
      ? {}
      : { originWalkHasSteepSlope: data.originWalkHasSteepSlope }),
    ...(data?.destinationWalkHasSteepSlope === undefined
      ? {}
      : { destinationWalkHasSteepSlope: data.destinationWalkHasSteepSlope }),
    ...(data?.blockedBy === undefined ? {} : { blockedBy: data.blockedBy }),
    ...(data?.directWalkMeters === undefined
      ? {}
      : { directWalkMeters: data.directWalkMeters }),
    ...(data?.directWalkHasSteps === undefined
      ? {}
      : { directWalkHasSteps: data.directWalkHasSteps }),
    ...(data?.directWalkHasSteepSlope === undefined
      ? {}
      : { directWalkHasSteepSlope: data.directWalkHasSteepSlope }),
    originStop: {
      stopId: originStopInfo?.id || "unknown",
      stopName: journey.from,
      distance: originStopInfo?.distance || 0,
      stop_lat: originStopInfo?.lat || 0,
      stop_lon: originStopInfo?.lng || 0,
      walkingTimeMinutes: originStopInfo?.walkingTimeMinutes,
      ...origin,
    },
    destinationStop: {
      stopId: destinationStopInfo?.id || "unknown",
      stopName: journey.to,
      distance: destinationStopInfo?.distance || 0,
      stop_lat: destinationStopInfo?.lat || 0,
      stop_lon: destinationStopInfo?.lng || 0,
      walkingTimeMinutes: destinationStopInfo?.walkingTimeMinutes,
      ...destination,
    },
  };
}
