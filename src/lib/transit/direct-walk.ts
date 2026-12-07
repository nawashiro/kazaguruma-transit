import { TRANSIT_PARAMS } from "./transit-params";

export interface DirectWalkInput {
  /** 出発地から目的地までの徒歩距離（メートル）。 */
  walkMeters: number;
  /** バスの出発地から目的地までの所要時間（分）。 */
  transitMinutes: number;
}

export interface DirectWalkSuggestion {
  /** 徒歩の所要時間（分）。端数は切り上げる。 */
  walkMinutes: number;
  /** 徒歩距離（メートル）。丸めずに返し、表示の直前に整数にする。 */
  walkMeters: number;
}

/**
 * 徒歩で直接向かう提案を出すかを判定する。距離の上限は停留所候補と同じ
 * `MAX_WALK_TO_STOP_METERS` を使う。バスの所要時間は待ちを含むドアツードアの
 * 値なので、出発時刻指定と到着時刻指定で同じ式になる。
 */
export function directWalkSuggestion({
  walkMeters,
  transitMinutes,
}: DirectWalkInput): DirectWalkSuggestion | null {
  if (!Number.isFinite(walkMeters) || !Number.isFinite(transitMinutes)) {
    return null;
  }
  if (walkMeters <= 0 || walkMeters > TRANSIT_PARAMS.MAX_WALK_TO_STOP_METERS) {
    return null;
  }
  const walkMinutes = Math.ceil(
    walkMeters / 1000 / TRANSIT_PARAMS.WALKING_SPEED_KM_MIN,
  );
  if (
    transitMinutes - walkMinutes <
    TRANSIT_PARAMS.DIRECT_WALK_MIN_SAVING_MINUTES
  ) {
    return null;
  }
  return { walkMinutes, walkMeters };
}
