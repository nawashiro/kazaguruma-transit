/**
 * トランジットサービス共通パラメータ
 * 検索に関するパラメータを一元管理する
 */
export const TRANSIT_PARAMS = {
  // 「なるべく歩きたくない、時間がかかってもいい」で候補に含める徒歩距離の上限
  // （メートル）。この距離を超える地点は経路検索の対象外になる。
  MAX_WALK_TO_STOP_METERS: 750,

  // 「歩いてもいい、早く着きたい」で候補に含める徒歩距離の上限（メートル）。
  // 千代田区の東西の広さと、時速2kmで45分かかる距離を根拠にする。
  MAX_WALK_TO_STOP_WHEN_WALKING_METERS: 1500,

  // この距離を超える徒歩区間に警告を出す（メートル）。
  WARN_WALK_TO_STOP_METERS: 500,

  // 経路の費用の重み。乗車1分を1とした分相当で数える。徒歩の重みは、
  // 乗換1回を徒歩の何メートルと等しいと見るかで決める。
  // 歩きたくない: 乗換1回60 = 徒歩500メートル。歩いてもいい: 乗換1回40 =
  // 徒歩1300メートル。
  ROUTE_COST_WEIGHTS: {
    // なるべく歩きたくない、時間がかかってもいい。
    avoidWalking: {
      walkPer100m: 12,
      waitPerMinute: 1,
      transfer: 60,
    },
    // 歩いてもいい、早く着きたい。
    allowWalking: {
      walkPer100m: 3.08,
      waitPerMinute: 1,
      transfer: 40,
    },
  },

  // 徒歩経路の選択で、階段1本を何メートルの徒歩距離と等しいと見るか。
  // 千代田区の実測では、階段を避ける迂回は1本あたり7〜31メートルだった。
  // 歩きたくないでは実測の上限を超える40メートルにして確実に避け、
  // 歩いてもいいでは8メートルにして短い迂回だけ避ける。
  STEPS_PENALTY_METERS: {
    avoidWalking: 40,
    allowWalking: 8,
  },

  // 時刻表示に使う歩行速度（時速キロメートル）。
  WALKING_SPEED_KM_H: 2,

  // 速度の基準の歩行速度（時速キロメートル）。
  // MAX_WALK_TO_STOP_METERSとWARN_WALK_TO_STOP_METERSはこの速度を根拠にした値であり、
  // 時刻の計算には使わない。
  WALK_DISTANCE_BASIS_KM_H: 3,

  // 歩行時間計算のために分速に変換（km/分）
  get WALKING_SPEED_KM_MIN(): number {
    return this.WALKING_SPEED_KM_H / 60;
  },

};
