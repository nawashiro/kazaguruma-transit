import {
  TransitQuery,
  StopQuery,
  TimetableQuery,
  TransitResponse,
  RouteSegment as ApiRouteSegment,
  TransferInfo as ApiTransferInfo,
  RouteQuery,
  Journey,
  NearbyStop,
} from "@/types/core";
import { loadConfig, TransitConfig } from "../config/config";
import { prisma } from "../db/prisma";
import { logger } from "@/utils/logger";
import {
  ROUTE_PARAMS,
  TimeTableRouter,
  type TimeTableRouteResult,
} from "./route-algorithm";
import { TRANSIT_PARAMS } from "./transit-params";
import {
  calculateJourneyDurationMinutes,
  calculateRouteSearchTime,
  parseGtfsTime,
} from "./walking";
import {
  calculateHaversineDistanceKm,
  selectNearbyStopsWithNearest,
} from "./stop-selection";
import {
  getWalkNetwork,
  prepareWalkSearch,
  walkLeg,
  type LngLat,
  type WalkRoute,
} from "./walk-network";
import {
  selectBestRouteCandidate,
  type RouteCandidateMetrics,
} from "./route-result-ranking";
import { routePriorityFor } from "./route-cost";

interface StopLocation {
  lat: number;
  lng: number;
  stopId: string;
  stopName: string;
}

/**
 * 停留所までの徒歩距離が上限を超え、経路を検索できなかった地点。
 * `field`はどちらの地点か、`meters`はその徒歩距離、`limitMeters`は検索に
 * 使った優先条件の上限（メートル）。
 */
export interface BlockedBy {
  field: "origin" | "destination";
  meters: number;
  limitMeters: number;
}

interface RouteSearchOutcome {
  journeys: Journey[];
  stops: NearbyStop[];
  blockedBy?: BlockedBy;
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
  /** 出発地から目的地まで直接歩く距離（メートル）。測れないときは持たない。 */
  directWalkMeters?: number;
  /** 出発地から目的地までの直徒歩が階段を通るか。 */
  directWalkHasSteps?: boolean;
  /** 出発地から目的地までの直徒歩が勾配8%超の坂を通るか。 */
  directWalkHasSteepSlope?: boolean;
}

interface DirectWalkMeasurement {
  meters: number;
  hasSteps: boolean;
  hasSteepSlope: boolean;
}

/**
 * 出発地から目的地までの直徒歩を、乗車停留所までの探索を使い回して測る。
 * 徒歩ネットワークへ接続できないときは`null`を返し、経路の結果を壊さない。
 */
function measureDirectWalk(
  graph: ReturnType<typeof getWalkNetwork>,
  originWalk: ReturnType<typeof prepareWalkSearch>,
  destination: { lat: number; lng: number },
): DirectWalkMeasurement | null {
  try {
    const leg = walkLeg(graph, originWalk, destination, { path: false });
    if (leg === null) {
      return null;
    }
    return {
      meters: leg.distanceKm * 1000,
      hasSteps: leg.containsSteps,
      hasSteepSlope: leg.containsSteepSlope,
    };
  } catch {
    return null;
  }
}

/**
 * 出発地と目的地の最寄り停留所までの徒歩距離から、経路検索の対象外になる
 * 地点を選ぶ。上限を超える地点が2つあるときは、遠い方を示す。
 */
function blockedLocation(
  originMeters: number,
  destinationMeters: number,
  limitMeters: number,
): BlockedBy | null {
  const originBlocked = !(originMeters <= limitMeters);
  const destinationBlocked = !(destinationMeters <= limitMeters);
  if (!originBlocked && !destinationBlocked) {
    return null;
  }
  if (originBlocked && destinationBlocked) {
    return originMeters >= destinationMeters
      ? { field: "origin", meters: originMeters, limitMeters }
      : { field: "destination", meters: destinationMeters, limitMeters };
  }
  return originBlocked
    ? { field: "origin", meters: originMeters, limitMeters }
    : { field: "destination", meters: destinationMeters, limitMeters };
}

// 内部で使用するRouteJourney インターフェース - 完全な移動経路を表現
interface RouteJourney {
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  segments: RouteSegment[];
  transfers: number;
  transferInfo?: TransferInfo;
}

// RouteSegment インターフェース - 移動経路のセグメントを表現
interface RouteSegment {
  type: "transit" | "transfer" | "wait";
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  fromStop: {
    id: string;
    name: string;
    lat: number;
    lng: number;
  };
  toStop: {
    id: string;
    name: string;
    lat: number;
    lng: number;
  };
  routeId?: string;
  routeName?: string;
  tripId?: string;
  waitMinutes?: number;
  transferInfo?: TransferInfo;
}

// TransferInfo インターフェース - 乗り換え情報を表現
interface TransferInfo {
  fromStop: {
    id: string;
    name: string;
    lat: number;
    lng: number;
  };
  toStop: {
    id: string;
    name: string;
    lat: number;
    lng: number;
  };
  distanceMeters: number;
  walkingTimeMinutes: number;
}

/** 0時からの経過秒。小数を含む。 */
function secondsSinceMidnight(date: Date): number {
  return (
    date.getHours() * 3600 +
    date.getMinutes() * 60 +
    date.getSeconds() +
    date.getMilliseconds() / 1000
  );
}

/** 乗り換えの待ち時間の合計（分）。乗り換えがなければ0。 */
function transferWaitMinutesOf(route: TimeTableRouteResult): number {
  if (route.transfers === 0 || route.nodes.length < 4) {
    return 0;
  }
  return (
    (parseGtfsTime(route.nodes[2].departureTime) -
      parseGtfsTime(route.nodes[1].arrivalTime)) /
    60
  );
}

/** バスの乗車時間の合計（分）。乗り換えの待ち時間を含めない。 */
function rideMinutesOf(route: TimeTableRouteResult): number {
  if (route.transfers === 0 || route.nodes.length < 4) {
    return (
      (parseGtfsTime(route.arrival) - parseGtfsTime(route.departure)) / 60
    );
  }
  const firstLeg =
    (parseGtfsTime(route.nodes[1].arrivalTime) -
      parseGtfsTime(route.nodes[0].departureTime)) /
    60;
  const secondLeg =
    (parseGtfsTime(route.nodes[3].arrivalTime) -
      parseGtfsTime(route.nodes[2].departureTime)) /
    60;
  return firstLeg + secondLeg;
}

/**
 * 統合トランジットサービスクラス
 * Prisma ORMを使用してデータベース操作を行い、トランジット関連の全ての機能を提供
 */
export class TransitService {
  private config: TransitConfig;
  private static instance: TransitService;
  private isDbInitialized = false;

  /**
   * プライベートコンストラクタでシングルトンパターンを実現
   */
  private constructor() {
    try {
      this.config = loadConfig();
      logger.log("[TransitService] 設定ファイルを読み込みました");
    } catch (error) {
      logger.error(
        "[TransitService] 設定ファイルの読み込みに失敗しました:",
        error
      );
      throw new Error("TransitService の初期化に失敗しました");
    }
  }

  /**
   * シングルトンインスタンスを取得
   */
  public static getInstance(): TransitService {
    if (!TransitService.instance) {
      TransitService.instance = new TransitService();
    }
    return TransitService.instance;
  }

  /**
   * データベース初期化
   * Prismaではコネクションプールが自動的に管理されるため、明示的な初期化は不要
   * 代わりにデータベースが利用可能かどうかをチェック
   */
  private async checkDatabase(): Promise<void> {
    if (this.isDbInitialized) {
      return;
    }

    try {
      logger.log("[TransitService] データベース接続を確認しています...");

      // 簡単なクエリを実行してデータベース接続を確認
      const count = await prisma.stop.count();

      logger.log(
        `[TransitService] データベース接続OK、${count}件のバス停データが存在します`
      );
      this.isDbInitialized = true;
    } catch (error) {
      logger.error("[TransitService] データベース接続エラー:", error);
      throw new Error("データベースに接続できませんでした");
    }
  }

  /**
   * トランジットクエリを処理する単一エントリーポイント
   * @param query トランジットクエリオブジェクト
   * @returns クエリ結果
   */
  public async process(query: TransitQuery): Promise<TransitResponse> {
    try {
      await this.checkDatabase();

      switch (query.type) {
        case "route":
          return await this.findRoute(query);
        case "stop":
          return await this.findStops(query);
        case "timetable":
          return await this.getTimetable(query);
        default:
          throw new Error("不明なクエリタイプ");
      }
    } catch (error) {
      logger.error(
        "[TransitService] クエリ処理中にエラーが発生しました:",
        error
      );
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "サーバーエラーが発生しました",
      };
    }
  }

  /**
   * バス停検索
   */
  private async findStops(query: StopQuery): Promise<TransitResponse> {
    try {
      logger.log(
        `[TransitService] バス停検索：${query.name || "位置情報から"}`
      );

      const { location, name, radius = 1 } = query;

      if (location) {
        return await this.findStopsByLocation(location, radius);
      }
      
      if (name) {
        return await this.findStopsByName(name);
      }
      
      return {
        success: false,
        error: "検索条件が指定されていません",
        data: { stops: [] },
      };
    } catch (error) {
      logger.error("[TransitService] バス停検索エラー:", error);
      return {
        success: false,
        error:
          error instanceof Error ? error.message : "バス停検索に失敗しました",
        data: { stops: [] },
      };
    }
  }

  private async findStopsByLocation(
    location: { lat: number; lng: number },
    radius: number
  ): Promise<TransitResponse> {
    const stops = await prisma.stop.findMany({
      select: {
        id: true,
        name: true,
        lat: true,
        lon: true,
      },
    });

    const stopsWithDistance = stops.map((stop) => {
      const distance = calculateHaversineDistanceKm(
        location.lat,
        location.lng,
        stop.lat,
        stop.lon
      );

      return {
        id: stop.id,
        name: stop.name,
        lat: stop.lat,
        lng: stop.lon,
        distance,
      };
    });

    const sortedStops = stopsWithDistance
      .filter((stop) => stop.distance <= radius)
      .sort((firstStop, secondStop) => firstStop.distance - secondStop.distance)
      .slice(0, 10);

    return {
      success: true,
      data: {
        stops: sortedStops,
      },
    };
  }

  private async findStopsByName(name: string): Promise<TransitResponse> {
    const stops = await prisma.stop.findMany({
      where: {
        name: {
          contains: name,
        },
      },
      select: {
        id: true,
        name: true,
        lat: true,
        lon: true,
      },
      orderBy: {
        name: "asc",
      },
      take: 10,
    });

    return {
      success: true,
      data: {
        stops: stops.map((stop) => ({
          id: stop.id,
          name: stop.name,
          lat: stop.lat,
          lng: stop.lon,
        })),
      },
    };
  }

  /**
   * 時刻表取得
   */
  private async getTimetable(query: TimetableQuery): Promise<TransitResponse> {
    try {
      const { stopId, time } = query;
      logger.log(`[TransitService] 時刻表取得：バス停ID ${stopId}`);

      const timeStr = this.formatTime(time ? new Date(time) : new Date());
      const dateObj = time ? new Date(time) : new Date();
      const dayOfWeek = dateObj.getDay(); // 0: 日曜日, 1: 月曜日, ...

      // 現在の日付をYYYYMMDD形式に変換
      const dateStr = dateObj.toISOString().split("T")[0].replace(/-/g, "");

      // Prismaを使用して時刻表データを取得
      const stopTimes = await prisma.stopTime.findMany({
        where: {
          stop_id: stopId,
          departure_time: {
            gte: timeStr,
          },
          trip: {
            service_id: {
              in: await this.getActiveServiceIds(dayOfWeek, dateStr),
            },
          },
        },
        include: {
          trip: {
            include: {
              route: true,
            },
          },
        },
        orderBy: {
          departure_time: "asc",
        },
        take: 30,
      });

      if (stopTimes.length === 0) {
        return {
          success: true,
          data: { timetable: [] },
        };
      }

      return {
        success: true,
        data: {
          timetable: stopTimes.map((entry) => ({
            departureTime: entry.departure_time || "",
            arrivalTime: entry.arrival_time || "",
            routeId: entry.trip.route_id,
            routeName:
              entry.trip.route.short_name || entry.trip.route.long_name || "",
            routeShortName: entry.trip.route.short_name || "",
            routeLongName: entry.trip.route.long_name || "",
            routeColor: entry.trip.route.color
              ? `#${entry.trip.route.color}`
              : "#000000",
            routeTextColor: entry.trip.route.text_color
              ? `#${entry.trip.route.text_color}`
              : "#FFFFFF",
            headsign: entry.trip.headsign,
            directionId: entry.trip.direction_id,
          })),
        },
      };
    } catch (error) {
      logger.error("[TransitService] 時刻表取得エラー:", error);
      return {
        success: false,
        error:
          error instanceof Error ? error.message : "時刻表取得に失敗しました",
        data: { timetable: [] },
      };
    }
  }

  /**
   * 指定された曜日と日付で有効なサービスIDを取得
   */
  private async getActiveServiceIds(
    dayOfWeek: number,
    dateStr: string
  ): Promise<string[]> {
    try {
      // 曜日のフィールド名をマッピング
      const dayFields = [
        "sunday",
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday",
      ];

      const field = dayFields[dayOfWeek];

      // 通常のカレンダールールに基づくサービスIDを取得
      const calendars = await prisma.calendar.findMany({
        where: {
          [field]: 1,
          start_date: {
            lte: dateStr,
          },
          end_date: {
            gte: dateStr,
          },
        },
        select: {
          service_id: true,
        },
      });

      // カレンダー日付の例外を取得
      const calendarDates = await prisma.calendarDate.findMany({
        where: {
          date: dateStr,
        },
        select: {
          service_id: true,
          exception_type: true,
        },
      });

      // 基本的なサービスID
      const serviceIds = new Set(
        calendars.map((calendar) => calendar.service_id)
      );

      // 例外処理
      calendarDates.forEach((date) => {
        if (date.exception_type === 1) {
          // 追加されるサービス
          serviceIds.add(date.service_id);
        } else if (date.exception_type === 2) {
          // 削除されるサービス
          serviceIds.delete(date.service_id);
        }
      });

      return Array.from(serviceIds);
    } catch (error) {
      logger.error("[TransitService] サービスID取得エラー:", error);
      return [];
    }
  }

  /**
   * 時刻をフォーマットする
   */
  private formatTime(time: Date | string): string {
    const date = typeof time === "string" ? new Date(time) : time;
    const hours = date.getHours().toString().padStart(2, "0");
    const minutes = date.getMinutes().toString().padStart(2, "0");
    return `${hours}:${minutes}:00`;
  }

  /**
   * 経路検索API
   */
  public async findRoute(query: RouteQuery): Promise<TransitResponse> {
    try {
      // 徒歩ネットワークを読めないときは、直線距離で代替せず失敗を返す。
      // 代替すると、artifactの更新漏れが精度の低い経路として静かに現れる。
      getWalkNetwork();
      logger.log(
        `[TransitService] 経路検索API: 出発地(${query.origin.lat}, ${
          query.origin.lng
        }), 目的地(${query.destination.lat}, ${query.destination.lng}), ${
          query.isDeparture ? "出発" : "到着"
        }時刻=${query.time}, はやさ優先=${query.prioritizeSpeed || false}`
      );
      const result = await this.searchRoute(query);
      return {
        success: true,
        data: {
          journeys: result.journeys,
          stops: result.stops,
          ...(result.blockedBy === undefined ? {} : { blockedBy: result.blockedBy }),
          ...(result.originWalkMeters === undefined
            ? {}
            : { originWalkMeters: result.originWalkMeters }),
          ...(result.destinationWalkMeters === undefined
            ? {}
            : { destinationWalkMeters: result.destinationWalkMeters }),
          ...(result.originWalkHasSteps === undefined
            ? {}
            : { originWalkHasSteps: result.originWalkHasSteps }),
          ...(result.destinationWalkHasSteps === undefined
            ? {}
            : { destinationWalkHasSteps: result.destinationWalkHasSteps }),
          ...(result.originWalkHasSteepSlope === undefined
            ? {}
            : { originWalkHasSteepSlope: result.originWalkHasSteepSlope }),
          ...(result.destinationWalkHasSteepSlope === undefined
            ? {}
            : {
                destinationWalkHasSteepSlope:
                  result.destinationWalkHasSteepSlope,
              }),
          ...(result.directWalkMeters === undefined
            ? {}
            : { directWalkMeters: result.directWalkMeters }),
          ...(result.directWalkHasSteps === undefined
            ? {}
            : { directWalkHasSteps: result.directWalkHasSteps }),
          ...(result.directWalkHasSteepSlope === undefined
            ? {}
            : { directWalkHasSteepSlope: result.directWalkHasSteepSlope }),
        },
      };
    } catch (error) {
      logger.error("[TransitService] API経路検索エラー:", error);
      return {
        success: false,
        error:
          error instanceof Error ? error.message : "経路検索に失敗しました",
        data: { journeys: [], stops: [] },
      };
    }
  }

  /**
   * 出発地点と目的地点の座標から、歩ける範囲の停留所の組み合わせを列挙し、
   * 費用が最小の経路を1つ選ぶ。
   */
  private async searchRoute(query: RouteQuery): Promise<RouteSearchOutcome> {
    try {
      const {
        origin,
        destination,
        time,
        isDeparture = true,
        prioritizeSpeed = false,
      } = query;
      const graph = getWalkNetwork();
      const stops = await prisma.stop.findMany({
        select: { id: true, name: true, lat: true, lon: true },
      });
      if (stops.length === 0) {
        return { journeys: [], stops: [] };
      }

      const limitMeters = TRANSIT_PARAMS.MAX_WALK_TO_STOP_METERS;
      const radiusKm = limitMeters / 1000;
      const stepPenaltyKm =
        TRANSIT_PARAMS.STEPS_PENALTY_METERS[routePriorityFor(prioritizeSpeed)] /
        1000;
      const originSelection = selectNearbyStopsWithNearest(
        stops,
        origin.lat,
        origin.lng,
        radiusKm,
        graph,
        { stepPenaltyKm },
      );
      const destinationSelection = selectNearbyStopsWithNearest(
        stops,
        destination.lat,
        destination.lng,
        radiusKm,
        graph,
        { stepPenaltyKm },
      );
      if (
        !Number.isFinite(originSelection.nearestMeters) ||
        !Number.isFinite(destinationSelection.nearestMeters)
      ) {
        return { journeys: [], stops: [] };
      }

      const blockedBy = blockedLocation(
        originSelection.nearestMeters,
        destinationSelection.nearestMeters,
        limitMeters,
      );
      if (blockedBy !== null) {
        logger.log(
          `[searchRoute] 最寄り停留所までの徒歩が上限を超える: ${blockedBy.field}=${blockedBy.meters.toFixed(0)}m, 上限=${limitMeters}m`,
        );
        return { journeys: [], stops: [], blockedBy };
      }

      const originStops = originSelection.nearby;
      const destinationStops = destinationSelection.nearby;
      if (originStops.length === 0 || destinationStops.length === 0) {
        return { journeys: [], stops: [] };
      }

      const userRequestedTime = time ? new Date(time) : new Date();
      const originWalk = prepareWalkSearch(graph, origin, { stepPenaltyKm });
      const directWalk = measureDirectWalk(graph, originWalk, destination);
      const destinationWalks = new Map<string, WalkRoute>();
      for (const stop of destinationStops) {
        const fromStop = prepareWalkSearch(
          graph,
          {
            lat: stop.lat ?? 0,
            lng: stop.lng ?? 0,
          },
          { stepPenaltyKm },
        );
        const leg = walkLeg(graph, fromStop, destination);
        if (leg !== null) {
          destinationWalks.set(stop.id, leg);
        }
      }

      const router = new TimeTableRouter();
      const candidates: Array<
        RouteCandidateMetrics & {
          journey: Journey;
          originStop: NearbyStop;
          destinationStop: NearbyStop;
          originWalkMeters: number;
          destinationWalkMeters: number;
          originWalkHasSteps: boolean;
          destinationWalkHasSteps: boolean;
          originWalkHasSteepSlope: boolean;
          destinationWalkHasSteepSlope: boolean;
        }
      > = [];

      for (const originStop of originStops) {
        const toFirstStop = walkLeg(graph, originWalk, {
          lat: originStop.lat ?? 0,
          lng: originStop.lng ?? 0,
        });
        if (toFirstStop === null) {
          continue;
        }
        const walkToFirstStop = toFirstStop.distanceKm;
        const walkTimeToFirstStop =
          walkToFirstStop / TRANSIT_PARAMS.WALKING_SPEED_KM_MIN;

        for (const destinationStop of destinationStops) {
          if (originStop.id === destinationStop.id) {
            continue;
          }
          const fromLastStop = destinationWalks.get(destinationStop.id);
          if (fromLastStop === undefined) {
            continue;
          }
          const walkFromLastStop = fromLastStop.distanceKm;
          const walkTimeFromLastStop =
            walkFromLastStop / TRANSIT_PARAMS.WALKING_SPEED_KM_MIN;
          const routeSearchTime = calculateRouteSearchTime(
            userRequestedTime,
            isDeparture,
            walkTimeToFirstStop,
            walkTimeFromLastStop,
          );
          const boardingReadyTime = new Date(
            userRequestedTime.getTime() + walkTimeToFirstStop * 60 * 1000,
          );

          const routes = await router.findOptimalRoute(
            originStop.id,
            destinationStop.id,
            routeSearchTime,
            isDeparture,
            ROUTE_PARAMS.MAX_TRANSFERS,
            ROUTE_PARAMS.DEFAULT_TIME_WINDOW,
          );
          for (const route of routes) {
            const from: StopLocation = {
              lat: originStop.lat ?? 0,
              lng: originStop.lng ?? 0,
              stopId: originStop.id,
              stopName: originStop.name,
            };
            const to: StopLocation = {
              lat: destinationStop.lat ?? 0,
              lng: destinationStop.lng ?? 0,
              stopId: destinationStop.id,
              stopName: destinationStop.name,
            };
            const built = this.buildRouteResult(
              route,
              from,
              to,
              walkToFirstStop,
              walkTimeToFirstStop,
              walkFromLastStop,
              walkTimeFromLastStop,
              isDeparture,
              time,
              userRequestedTime,
              toFirstStop.path,
              fromLastStop.path,
            );
            candidates.push({
              journey: built.journey,
              originStop: {
                ...originStop,
                walkingTimeMinutes: Math.ceil(walkTimeToFirstStop),
              },
              destinationStop: {
                ...destinationStop,
                walkingTimeMinutes: Math.ceil(walkTimeFromLastStop),
              },
              originWalkMeters: walkToFirstStop * 1000,
              destinationWalkMeters: walkFromLastStop * 1000,
              originWalkHasSteps: toFirstStop.containsSteps,
              destinationWalkHasSteps: fromLastStop.containsSteps,
              originWalkHasSteepSlope: toFirstStop.containsSteepSlope,
              destinationWalkHasSteepSlope: fromLastStop.containsSteepSlope,
              totalWalkingDistance: walkToFirstStop + walkFromLastStop,
              departure: route.departure,
              arrival: route.arrival,
              transfers: route.transfers,
              firstWaitMinutes: Math.max(
                0,
                (parseGtfsTime(route.departure) -
                  secondsSinceMidnight(boardingReadyTime)) /
                  60,
              ),
              transferWaitMinutes: transferWaitMinutesOf(route),
              rideMinutes: rideMinutesOf(route),
            });
          }
        }
      }

      if (candidates.length === 0) {
        return { journeys: [], stops: [] };
      }

      const best = selectBestRouteCandidate(candidates, {
        prioritizeSpeed,
        isDeparture,
        ...(isDeparture
          ? {}
          : { arrivalLimit: this.formatTime(userRequestedTime) }),
      });
      if (best === undefined) {
        return { journeys: [], stops: [] };
      }

      return {
        journeys: [best.journey],
        stops: [
          {
            id: "user_origin",
            name: "出発地点",
            distance: 0,
            lat: origin.lat,
            lng: origin.lng,
          },
          best.originStop,
          best.destinationStop,
          {
            id: "user_destination",
            name: "目的地点",
            distance: 0,
            lat: destination.lat,
            lng: destination.lng,
          },
        ],
        originWalkMeters: best.originWalkMeters,
        destinationWalkMeters: best.destinationWalkMeters,
        originWalkHasSteps: best.originWalkHasSteps,
        destinationWalkHasSteps: best.destinationWalkHasSteps,
        originWalkHasSteepSlope: best.originWalkHasSteepSlope,
        destinationWalkHasSteepSlope: best.destinationWalkHasSteepSlope,
        ...(directWalk === null
          ? {}
          : {
              directWalkMeters: directWalk.meters,
              directWalkHasSteps: directWalk.hasSteps,
              directWalkHasSteepSlope: directWalk.hasSteepSlope,
            }),
      };
    } catch (error) {
      logger.error("[TransitService] 経路検索エラー:", error);
      return { journeys: [], stops: [] };
    }
  }

  /**
   * 内部のRouteJourney型をAPIのJourney型に変換するヘルパーメソッド
   */
  private transformToJourney(
    journey: RouteJourney,
    fromStop: StopLocation,
    toStop: StopLocation
  ): Journey {
    // 内部のRouteSegmentをAPI用のRouteSegmentに変換
    const convertSegments = (segments: RouteSegment[]): ApiRouteSegment[] => {
      return segments.map((segment) => ({
        from: segment.fromStop.name,
        to: segment.toStop.name,
        departure: segment.departureTime,
        arrival: segment.arrivalTime,
        duration: segment.durationMinutes,
        route: segment.routeName || segment.routeId || "",
        color: "#000000",
        textColor: "#FFFFFF",
      }));
    };

    // 内部のTransferInfoをAPI用のTransferInfoに変換
    const convertTransferInfo = (
      info?: TransferInfo
    ): ApiTransferInfo | undefined => {
      if (!info) return undefined;
      return {
        stop: info.fromStop.name,
        waitTime: Math.round(info.walkingTimeMinutes || 0),
        location: {
          lat: info.fromStop.lat,
          lng: info.fromStop.lng,
        },
      };
    };

    return {
      departure: journey.departureTime,
      arrival: journey.arrivalTime,
      duration: journey.durationMinutes,
      transfers: journey.transfers,
      from: fromStop.stopName,
      to: toStop.stopName,
      segments: journey.segments
        ? convertSegments(journey.segments)
        : undefined,
      transferInfo: journey.transferInfo
        ? convertTransferInfo(journey.transferInfo)
        : undefined,
    };
  }

  /**
   * 時刻表ベースのルート結果をRouteJourney形式に変換
   */
  private convertTimeTableRouteToJourney(
    route: TimeTableRouteResult,
    fromStop: StopLocation,
    toStop: StopLocation
  ): RouteJourney {
    logger.log(
      `経路変換: ${fromStop.stopName} から ${toStop.stopName} への経路を変換します`
    );

    if (route.transfers === 0) {
      // 直行便の場合
      return {
        departureTime: route.departure,
        arrivalTime: route.arrival,
        durationMinutes: Math.round(route.totalDuration),
        segments: [
          {
            type: "transit",
            departureTime: route.departure,
            arrivalTime: route.arrival,
            durationMinutes: Math.round(route.totalDuration),
            fromStop: {
              id: route.nodes[0].stopId,
              name: route.nodes[0].stopName,
              lat: route.nodes[0].stopLat,
              lng: route.nodes[0].stopLon,
            },
            toStop: {
              id: route.nodes[1].stopId,
              name: route.nodes[1].stopName,
              lat: route.nodes[1].stopLat,
              lng: route.nodes[1].stopLon,
            },
            routeId: route.nodes[0].routeId,
            routeName: route.nodes[0].routeName,
            tripId: route.nodes[0].tripId,
          },
        ],
        transfers: 0,
      };
    } else {
      // 乗換が必要な場合
      const firstLeg: RouteSegment = {
        type: "transit",
        departureTime: route.nodes[0].departureTime,
        arrivalTime: route.nodes[1].arrivalTime,
        durationMinutes: this.calculateDurationMinutes(
          route.nodes[0].departureTime,
          route.nodes[1].arrivalTime
        ),
        fromStop: {
          id: route.nodes[0].stopId,
          name: route.nodes[0].stopName,
          lat: route.nodes[0].stopLat,
          lng: route.nodes[0].stopLon,
        },
        toStop: {
          id: route.nodes[1].stopId,
          name: route.nodes[1].stopName,
          lat: route.nodes[1].stopLat,
          lng: route.nodes[1].stopLon,
        },
        routeId: route.nodes[0].routeId,
        routeName: route.nodes[0].routeName,
        tripId: route.nodes[0].tripId,
      };

      const secondLeg: RouteSegment = {
        type: "transit",
        departureTime: route.nodes[2].departureTime,
        arrivalTime: route.nodes[3].arrivalTime,
        durationMinutes: this.calculateDurationMinutes(
          route.nodes[2].departureTime,
          route.nodes[3].arrivalTime
        ),
        fromStop: {
          id: route.nodes[2].stopId,
          name: route.nodes[2].stopName,
          lat: route.nodes[2].stopLat,
          lng: route.nodes[2].stopLon,
        },
        toStop: {
          id: route.nodes[3].stopId,
          name: route.nodes[3].stopName,
          lat: route.nodes[3].stopLat,
          lng: route.nodes[3].stopLon,
        },
        routeId: route.nodes[2].routeId,
        routeName: route.nodes[2].routeName,
        tripId: route.nodes[2].tripId,
      };

      // waitTimeを使用
      const waitTime = this.calculateDurationMinutes(
        route.nodes[1].arrivalTime,
        route.nodes[2].departureTime
      );

      const transferInfo: TransferInfo = {
        fromStop: {
          id: route.nodes[1].stopId,
          name: route.nodes[1].stopName,
          lat: route.nodes[1].stopLat,
          lng: route.nodes[1].stopLon,
        },
        toStop: {
          id: route.nodes[2].stopId,
          name: route.nodes[2].stopName,
          lat: route.nodes[2].stopLat,
          lng: route.nodes[2].stopLon,
        },
        // 探索は降車停留所と同じ停留所からの乗り継ぎだけを生成するため、乗換の徒歩距離は0になる。
        // 異なる停留所へ歩く乗換を扱うときは、停留所間の徒歩距離をここへ入れる。
        distanceMeters: 0,
        // 乗換に要する時間は待ち時間だけである。徒歩時間ではない。
        walkingTimeMinutes: waitTime,
      };

      return {
        departureTime: route.departure,
        arrivalTime: route.arrival,
        durationMinutes: Math.round(route.totalDuration),
        segments: [firstLeg, secondLeg],
        transfers: route.transfers,
        transferInfo: transferInfo,
      };
    }
  }

  /**
   * 所要時間を分単位で計算する
   */
  private calculateDurationMinutes(startTime: string, endTime: string): number {
    return (parseGtfsTime(endTime) - parseGtfsTime(startTime)) / 60;
  }

  /**
   * ルート結果を構築する
   */
  private buildRouteResult(
    selectedRoute: TimeTableRouteResult,
    from: StopLocation,
    to: StopLocation,
    walkToFirstStop: number,
    walkTimeToFirstStop: number,
    walkFromLastStop: number,
    walkTimeFromLastStop: number,
    isDeparture: boolean,
    time?: string,
    userRequestedTime?: Date,
    originWalkPath?: LngLat[],
    destinationWalkPath?: LngLat[]
  ) {
    const totalWalkingDistance = walkToFirstStop + walkFromLastStop;

    const journey = this.convertTimeTableRouteToJourney(selectedRoute, from, to);
    const totalDuration = calculateJourneyDurationMinutes({
      isDeparture,
      requestedTime: this.formatTime(userRequestedTime ?? new Date()),
      transitDepartureTime: selectedRoute.departure,
      transitArrivalTime: selectedRoute.arrival,
      walkToFirstStopMinutes: walkTimeToFirstStop,
      walkFromLastStopMinutes: walkTimeFromLastStop,
    });

    const convertedJourney = this.transformToJourney(journey, from, to);
    convertedJourney.walkingDistanceKm = totalWalkingDistance;
    convertedJourney.walkingTimeMinutes = Math.round(walkTimeToFirstStop + walkTimeFromLastStop);
    convertedJourney.originWalkPath = originWalkPath;
    convertedJourney.destinationWalkPath = destinationWalkPath;
    convertedJourney.duration = Math.round(totalDuration);

    if (isDeparture && time && userRequestedTime) {
      convertedJourney.userRequestedDepartureTime = this.formatTime(userRequestedTime);
    }

    return {
      journey: convertedJourney,
      totalWalkingDistance,
      totalDuration,
    };
  }

  /**
   * 全てのルートとその停留所を取得
   */
  async getAllRoutesWithStops(): Promise<{ route: string; stops: string[] }[]> {
    try {
      const routes = await prisma.route.findMany({
        select: {
          id: true,
          short_name: true,
          long_name: true,
          trips: {
            select: {
              stop_times: {
                select: {
                  stop: {
                    select: {
                      id: true,
                      name: true,
                    },
                  },
                },
                orderBy: {
                  stop_sequence: 'asc',
                },
              },
            },
          },
        },
        orderBy: {
          short_name: 'asc',
        },
      });

      return routes.map(route => {
        const routeName = route.short_name || route.long_name || route.id;
        
        if (!route.trips || route.trips.length === 0) {
          return { route: routeName, stops: [] };
        }

        // 全てのトリップから重複を除いてバス停名のリストを作成
        const uniqueStops = new Set<string>();
        route.trips.forEach(trip => {
          trip.stop_times.forEach(stopTime => {
            uniqueStops.add(stopTime.stop.name);
          });
        });

        return {
          route: routeName,
          stops: Array.from(uniqueStops),
        };
      });
    } catch (error) {
      logger.error("[TransitService] ルート・バス停取得エラー:", error);
      return [];
    }
  }
}
