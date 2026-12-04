/**
 * トランジットサービス共通パラメータ
 * 検索に関するパラメータを一元管理する
 */
export const TRANSIT_PARAMS = {
  // 出発地・目的地から乗り降りする停留所まで歩ける距離の上限（メートル）。
  // この距離を超える地点は経路検索の対象外になる。
  MAX_WALK_TO_STOP_METERS: 750,

  // この距離を超える徒歩区間に警告を出す（メートル）。
  WARN_WALK_TO_STOP_METERS: 500,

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

  // 経路検索時のパラメータ
  ROUTE_SEARCH: {
    // 検索対象とするバス停の最大数
    MAX_ORIGIN_STOPS: 5,
    MAX_DEST_STOPS: 5,
  },
};
