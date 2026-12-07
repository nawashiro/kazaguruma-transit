import { TRANSIT_PARAMS } from "./transit-params";

/** 徒歩距離の段階。警告線以下は通常、上限以下は遠い、それを超えると遠すぎる。 */
export type WalkAccessLevel = "near" | "far" | "tooFar";

/**
 * 画面とAPIが同じ判定を使うための関数。徒歩ネットワークを読む重い処理は
 * 持たないため、クライアントからも読み込める。
 */
export function walkAccessLevel(meters: number): WalkAccessLevel {
  if (meters <= TRANSIT_PARAMS.WARN_WALK_TO_STOP_METERS) {
    return "near";
  }
  if (meters <= TRANSIT_PARAMS.MAX_WALK_TO_STOP_METERS) {
    return "far";
  }
  return "tooFar";
}

/** 徒歩距離に応じた警告の文言。通常の距離には警告しない。 */
export const WALK_WARNING_LABEL: Record<WalkAccessLevel, string | null> = {
  near: null,
  far: "バス停から遠い",
  tooFar: "バス停から遠すぎ",
};

/** 警告を表示する距離か。距離が分からない候補には警告しない。 */
export function hasWalkWarning(meters?: number): boolean {
  return meters !== undefined && walkAccessLevel(meters) !== "near";
}

/** 遠すぎる地点で、経路を検索できない理由を述べる文。 */
export const WALK_TOO_FAR_WARNING = "ここから行くには遠すぎます！";

/**
 * 住所も徒歩距離も無い地点は、地点索引の範囲外にある。千代田区の外の地点は
 * 経路検索の対象にできないため、遠さではなく範囲外として示す。
 */
export const OUTSIDE_SERVICE_AREA_WARNING = {
  badge: "千代田区の範囲外",
  description:
    "千代田区の外の地点は経路を検索できません。住所か建物名で地点を選び直してください。",
} as const;

type PlacePosition = {
  lat: number;
  lng: number;
  address?: string;
  walkMeters?: number;
};

/** 住所も徒歩距離も無い地点か。範囲外の警告を出すかの判定に使う。 */
export function isOutsideServiceArea(place: PlacePosition): boolean {
  return (place.address?.trim() ?? "") === "" && place.walkMeters === undefined;
}

/**
 * 経路を検索できない地点か。範囲外の地点と、最寄り停留所まで上限を超えて
 * 遠い地点を含む。2つの警告を同じ地点へ同時に出さないため、判定をここに閉じる。
 */
export function isUnsearchablePlace(place: PlacePosition): boolean {
  if (isOutsideServiceArea(place)) {
    return true;
  }
  return (
    place.walkMeters !== undefined &&
    walkAccessLevel(place.walkMeters) === "tooFar"
  );
}

/** 階段と坂の警告の文言。バッジは種別、説明は同じ行で何があるかを述べる。 */
export const STEPS_WARNING = {
  badge: "階段",
  description: "この道には1つ以上の階段があります。",
} as const;

export const SLOPE_WARNING = {
  badge: "坂道",
  description: "この道には勾配8%を超える坂があります。",
} as const;
