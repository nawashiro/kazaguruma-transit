import { TRANSIT_PARAMS } from "./transit-params";

/** 経路の費用の重みを選ぶ優先条件。 */
export type RoutePriority = "avoidWalking" | "allowWalking";

export interface RouteCostInput {
  /** 経路に含まれる徒歩距離（メートル）。 */
  walkMeters: number;
  /** 最初の乗車までの待ち時間（分）。 */
  firstWaitMinutes: number;
  /** 乗り換えの待ち時間の合計（分）。 */
  transferWaitMinutes: number;
  /** 乗車の回数。乗り換え回数に1を足した値。 */
  boardings: number;
  /** バスの乗車時間の合計（分）。 */
  rideMinutes: number;
  /** 階段を通る徒歩区間の数。 */
  stepLegs: number;
}

/** 優先条件に対応する重み。費用の式は変えず、値だけを切り替える。 */
export function routeCostWeights(priority: RoutePriority) {
  return TRANSIT_PARAMS.ROUTE_COST_WEIGHTS[priority];
}

/** はやさ優先かどうかを、費用の重みの優先条件へ読み替える。 */
export function routePriorityFor(prioritizeSpeed: boolean): RoutePriority {
  return prioritizeSpeed ? "allowWalking" : "avoidWalking";
}

/**
 * 経路の費用を分相当で返す。乗車1分を1とし、徒歩は100メートル単位、
 * 乗り換えと階段は1回単位で数える。坂は費用に含めない。
 */
export function calculateRouteCost(
  input: RouteCostInput,
  priority: RoutePriority,
): number {
  const weights = routeCostWeights(priority);
  return (
    weights.walkPer100m * (input.walkMeters / 100) +
    weights.waitPerMinute *
      (input.firstWaitMinutes + input.transferWaitMinutes) +
    weights.transfer * Math.max(0, input.boardings - 1) +
    input.rideMinutes +
    weights.steps * input.stepLegs
  );
}

/** 優先条件ごとの、候補に含める徒歩距離の上限（メートル）。 */
export function walkLimitMetersFor(prioritizeSpeed: boolean): number {
  return prioritizeSpeed
    ? TRANSIT_PARAMS.MAX_WALK_TO_STOP_WHEN_WALKING_METERS
    : TRANSIT_PARAMS.MAX_WALK_TO_STOP_METERS;
}
