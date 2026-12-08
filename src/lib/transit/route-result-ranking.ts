import {
  calculateRouteCost,
  routePriorityFor,
  type RouteCostInput,
} from "./route-cost";
import { parseGtfsTime } from "./walking";

/** 経路の選択に使う候補の値。表示する値と同じ実測値を持つ。 */
export interface RouteCandidateMetrics {
  /** 経路に含まれる徒歩距離（キロメートル）。 */
  totalWalkingDistance: number;
  departure: string;
  arrival: string;
  transfers: number;
  /** 最初の乗車までの待ち時間（分）。 */
  firstWaitMinutes: number;
  /** 乗り換えの待ち時間の合計（分）。 */
  transferWaitMinutes: number;
  /** バスの乗車時間の合計（分）。 */
  rideMinutes: number;
}

export interface RouteSelectionOptions {
  prioritizeSpeed: boolean;
  isDeparture: boolean;
  /**
   * 到着時刻指定で、到着を許す時刻（GTFS形式）。これを過ぎて着く候補は
   * 比較の対象にしない。省略時は制限しない。
   */
  arrivalLimit?: string;
}

/**
 * 候補の費用。到着時刻指定では最初の乗車までの待ちを数えない。到着指定では
 * 出発時刻を利用者が選べるため、早く出て待つ経路を安く見せない。
 */
export function routeCandidateCost(
  candidate: RouteCandidateMetrics,
  options: RouteSelectionOptions,
): number {
  const input: RouteCostInput = {
    walkMeters: candidate.totalWalkingDistance * 1000,
    firstWaitMinutes: options.isDeparture ? candidate.firstWaitMinutes : 0,
    transferWaitMinutes: candidate.transferWaitMinutes,
    boardings: candidate.transfers + 1,
    rideMinutes: candidate.rideMinutes,
  };
  return calculateRouteCost(input, routePriorityFor(options.prioritizeSpeed));
}

/**
 * 費用、到着時刻、徒歩距離の短さの順に比べる。到着時刻は、出発時刻指定
 * では早い方、到着時刻指定では遅い方を選ぶ。そこまで同じなら、出発時刻
 * 指定では出発の早い経路、到着時刻指定では出発の遅い経路を選ぶ。
 */
function isBetter<Candidate extends RouteCandidateMetrics>(
  candidate: Candidate,
  best: Candidate,
  options: RouteSelectionOptions,
): boolean {
  const candidateCost = routeCandidateCost(candidate, options);
  const bestCost = routeCandidateCost(best, options);
  if (candidateCost !== bestCost) {
    return candidateCost < bestCost;
  }
  const candidateArrival = parseGtfsTime(candidate.arrival);
  const bestArrival = parseGtfsTime(best.arrival);
  if (candidateArrival !== bestArrival) {
    return options.isDeparture
      ? candidateArrival < bestArrival
      : candidateArrival > bestArrival;
  }
  if (candidate.totalWalkingDistance !== best.totalWalkingDistance) {
    return candidate.totalWalkingDistance < best.totalWalkingDistance;
  }
  const candidateDeparture = parseGtfsTime(candidate.departure);
  const bestDeparture = parseGtfsTime(best.departure);
  if (candidateDeparture === bestDeparture) {
    return false;
  }
  return options.isDeparture
    ? candidateDeparture < bestDeparture
    : candidateDeparture > bestDeparture;
}

/** 優先条件に従って最適な経路候補を返す。 */
export function selectBestRouteCandidate<
  Candidate extends RouteCandidateMetrics,
>(
  candidates: readonly Candidate[],
  options: RouteSelectionOptions,
): Candidate | undefined {
  const limit =
    options.arrivalLimit === undefined
      ? undefined
      : parseGtfsTime(options.arrivalLimit);
  let best: Candidate | undefined;
  for (const candidate of candidates) {
    if (
      limit !== undefined &&
      !options.isDeparture &&
      parseGtfsTime(candidate.arrival) > limit
    ) {
      continue;
    }
    if (best === undefined || isBetter(candidate, best, options)) {
      best = candidate;
    }
  }
  return best;
}
