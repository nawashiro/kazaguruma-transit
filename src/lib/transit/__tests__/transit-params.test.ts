import { TRANSIT_PARAMS } from "../transit-params";

describe("TRANSIT_PARAMS", () => {
  test("分速は時刻表示に使う歩行速度から導く", () => {
    expect(TRANSIT_PARAMS.WALKING_SPEED_KM_H).toBe(2);
    expect(TRANSIT_PARAMS.WALKING_SPEED_KM_MIN).toBeCloseTo(1 / 30, 10);
  });

  test("距離の基準の速度は時刻表示の速度と別に保つ", () => {
    expect(TRANSIT_PARAMS.WALK_DISTANCE_BASIS_KM_H).toBe(3);
  });
});
