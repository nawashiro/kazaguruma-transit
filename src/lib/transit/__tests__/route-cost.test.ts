import {
  calculateRouteCost,
  walkLimitMetersFor,
  type RouteCostInput,
} from "../route-cost";
import { TRANSIT_PARAMS } from "../transit-params";

const flatWalk: RouteCostInput = {
  walkMeters: 800,
  firstWaitMinutes: 0,
  transferWaitMinutes: 0,
  boardings: 1,
  rideMinutes: 34,
};

describe("calculateRouteCost", () => {
  it("徒歩800メートルと乗車34分の経路の費用を、徒歩分と乗車分の和で返す", () => {
    const weights = TRANSIT_PARAMS.ROUTE_COST_WEIGHTS.allowWalking;

    expect(calculateRouteCost(flatWalk, "allowWalking")).toBeCloseTo(
      weights.walkPer100m * 8 + 34,
      10,
    );
  });

  it("坂を通る区間を渡しても費用に使わない", () => {
    const withSlope = { ...flatWalk, steepLegs: 2 } as RouteCostInput;

    expect(calculateRouteCost(withSlope, "avoidWalking")).toBeCloseTo(
      calculateRouteCost(flatWalk, "avoidWalking"),
      10,
    );
  });

  it("階段を通る徒歩区間を渡しても費用に使わない", () => {
    const withSteps = { ...flatWalk, containsSteps: true } as RouteCostInput;

    expect(calculateRouteCost(withSteps, "avoidWalking")).toBeCloseTo(
      calculateRouteCost(flatWalk, "avoidWalking"),
      10,
    );
    expect(calculateRouteCost(withSteps, "allowWalking")).toBeCloseTo(
      calculateRouteCost(flatWalk, "allowWalking"),
      10,
    );
  });

  it("歩きたくない場合、乗換1回は徒歩500メートルと同じ費用になる", () => {
    const walk500m = {
      ...flatWalk,
      walkMeters: 500,
      rideMinutes: 0,
    };
    const oneTransfer = {
      ...flatWalk,
      walkMeters: 0,
      rideMinutes: 0,
      boardings: 2,
    };

    expect(calculateRouteCost(oneTransfer, "avoidWalking")).toBeCloseTo(
      calculateRouteCost(walk500m, "avoidWalking"),
      10,
    );
  });

  it("歩いてもいい場合、乗換1回は徒歩1300メートルと同じ費用になる", () => {
    const walk1300m = {
      ...flatWalk,
      walkMeters: 1300,
      rideMinutes: 0,
    };
    const oneTransfer = {
      ...flatWalk,
      walkMeters: 0,
      rideMinutes: 0,
      boardings: 2,
    };

    // 1300メートルは 3.08 × 13 = 40.04 で、乗換1回の40にほぼ等しい。
    expect(
      Math.abs(
        calculateRouteCost(oneTransfer, "allowWalking") -
          calculateRouteCost(walk1300m, "allowWalking"),
      ),
    ).toBeLessThan(0.1);
  });

  it("優先条件が違うと同じ徒歩距離でも費用が変わる", () => {
    expect(calculateRouteCost(flatWalk, "avoidWalking")).toBeGreaterThan(
      calculateRouteCost(flatWalk, "allowWalking"),
    );
  });

  it("乗換1回を乗降回数2として重みに掛ける", () => {
    const transfer = {
      ...flatWalk,
      transferWaitMinutes: 5,
      boardings: 2,
      rideMinutes: 20,
    };
    const weights = TRANSIT_PARAMS.ROUTE_COST_WEIGHTS.avoidWalking;

    expect(calculateRouteCost(transfer, "avoidWalking")).toBeCloseTo(
      weights.walkPer100m * 8 +
        weights.waitPerMinute * 5 +
        weights.transfer +
        20,
      10,
    );
  });
});

describe("walkLimitMetersFor", () => {
  it("歩きたくない場合は750メートルを返す", () => {
    expect(walkLimitMetersFor(false)).toBe(
      TRANSIT_PARAMS.MAX_WALK_TO_STOP_METERS,
    );
    expect(walkLimitMetersFor(false)).toBe(750);
  });

  it("歩いてもいい場合は1500メートルを返す", () => {
    expect(walkLimitMetersFor(true)).toBe(
      TRANSIT_PARAMS.MAX_WALK_TO_STOP_WHEN_WALKING_METERS,
    );
    expect(walkLimitMetersFor(true)).toBe(1500);
  });
});
