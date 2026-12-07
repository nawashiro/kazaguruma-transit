import { TRANSIT_PARAMS } from "../transit-params";

describe("TRANSIT_PARAMS", () => {
  test("分速は時刻表示に使う歩行速度から導く", () => {
    expect(TRANSIT_PARAMS.WALKING_SPEED_KM_H).toBe(2);
    expect(TRANSIT_PARAMS.WALKING_SPEED_KM_MIN).toBeCloseTo(1 / 30, 10);
  });

  test("距離の基準の速度は時刻表示の速度と別に保つ", () => {
    expect(TRANSIT_PARAMS.WALK_DISTANCE_BASIS_KM_H).toBe(3);
  });

  test("歩きたくない場合の徒歩の重みは歩いてもいい場合より大きい", () => {
    const avoid = TRANSIT_PARAMS.ROUTE_COST_WEIGHTS.avoidWalking;
    const allow = TRANSIT_PARAMS.ROUTE_COST_WEIGHTS.allowWalking;
    expect(avoid.walkPer100m).toBeGreaterThan(allow.walkPer100m);
    expect(avoid.transfer).toBeGreaterThan(0);
    expect(allow.transfer).toBeGreaterThan(0);
  });

  test("乗換1回の重みはどちらの優先条件でも徒歩の重みより大きい", () => {
    for (const weights of Object.values(TRANSIT_PARAMS.ROUTE_COST_WEIGHTS)) {
      expect(weights.transfer).toBeGreaterThan(weights.walkPer100m);
    }
  });

  test("階段1本のペナルティは歩きたくない側で大きい", () => {
    expect(TRANSIT_PARAMS.STEPS_PENALTY_METERS.avoidWalking).toBe(
      40,
    );
    expect(TRANSIT_PARAMS.STEPS_PENALTY_METERS.allowWalking).toBe(8);
    expect(TRANSIT_PARAMS.STEPS_PENALTY_METERS.avoidWalking).toBeGreaterThan(
      TRANSIT_PARAMS.STEPS_PENALTY_METERS.allowWalking,
    );
  });

  test("徒歩の提案を出す節約時間は5分とする", () => {
    expect(TRANSIT_PARAMS.DIRECT_WALK_MIN_SAVING_MINUTES).toBe(5);
  });
});
