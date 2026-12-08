import {
  routeCandidateCost,
  selectBestRouteCandidate,
  type RouteCandidateMetrics,
  type RouteSelectionOptions,
} from "../route-result-ranking";
import { calculateRouteCost, routePriorityFor } from "../route-cost";

interface TestCandidate extends RouteCandidateMetrics {
  id: string;
}

function candidate(
  id: string,
  metrics: Partial<RouteCandidateMetrics> = {},
): TestCandidate {
  return {
    id,
    totalWalkingDistance: 0.1,
    departure: "10:29:00",
    arrival: "11:00:00",
    transfers: 0,
    firstWaitMinutes: 0,
    transferWaitMinutes: 0,
    rideMinutes: 31,
    ...metrics,
  };
}

const walking: RouteSelectionOptions = {
  prioritizeSpeed: false,
  isDeparture: true,
};
const speedy: RouteSelectionOptions = { prioritizeSpeed: true, isDeparture: true };
const arrivalMode: RouteSelectionOptions = {
  prioritizeSpeed: false,
  isDeparture: false,
};

function costOf(
  item: TestCandidate,
  options: RouteSelectionOptions,
): number {
  return calculateRouteCost(
    {
      walkMeters: item.totalWalkingDistance * 1000,
      firstWaitMinutes: options.isDeparture ? item.firstWaitMinutes : 0,
      transferWaitMinutes: item.transferWaitMinutes,
      boardings: item.transfers + 1,
      rideMinutes: item.rideMinutes,
    },
    routePriorityFor(options.prioritizeSpeed),
  );
}

function chosen(
  candidates: TestCandidate[],
  options: RouteSelectionOptions,
): TestCandidate | undefined {
  return selectBestRouteCandidate(candidates, options);
}

describe("selectBestRouteCandidate", () => {
  test("徒歩優先では乗換が5分早いだけなら直通を選ぶ", () => {
    const direct = candidate("direct");
    const transfer = candidate("transfer", {
      transfers: 1,
      rideMinutes: 26,
      arrival: "10:55:00",
    });

    expect(chosen([transfer, direct], walking)?.id).toBe("direct");
  });

  test("乗換の到着が35分早いときも、費用の小さい方を選ぶ", () => {
    const direct = candidate("direct", { rideMinutes: 61, arrival: "11:30:00" });
    const transfer = candidate("transfer", {
      transfers: 1,
      rideMinutes: 26,
      arrival: "10:55:00",
    });

    const picked = chosen([direct, transfer], walking)!;

    expect(costOf(picked, walking)).toBe(
      Math.min(costOf(direct, walking), costOf(transfer, walking)),
    );
    expect(picked.id).toBe("direct");
  });

  test("乗換の到着がちょうど30分早いだけでは乗換を選ばない", () => {
    const direct = candidate("direct", { rideMinutes: 56, arrival: "11:25:00" });
    const transfer = candidate("transfer", {
      transfers: 1,
      rideMinutes: 26,
      arrival: "10:55:00",
    });

    expect(chosen([direct, transfer], walking)?.id).toBe("direct");
  });

  test("直通がなければ乗換を選ぶ", () => {
    const transfer = candidate("transfer", { transfers: 1 });

    expect(chosen([transfer], walking)?.id).toBe("transfer");
  });

  test("はやさ優先でも乗換を到着時刻だけで避けない", () => {
    const direct = candidate("direct", { rideMinutes: 56, arrival: "11:25:00" });
    const transfer = candidate("transfer", {
      transfers: 1,
      rideMinutes: 16,
      arrival: "10:55:00",
    });

    expect(chosen([direct, transfer], speedy)?.id).toBe("transfer");
  });

  test("歩いてもいい場合は徒歩の重みが小さく、徒歩の多い直通が勝ちやすい", () => {
    const direct = candidate("direct", {
      totalWalkingDistance: 0.8,
      rideMinutes: 9,
      arrival: "10:58:00",
    });
    const transfer = candidate("transfer", {
      totalWalkingDistance: 0.165,
      transfers: 1,
      rideMinutes: 29,
      arrival: "10:58:00",
    });

    expect(chosen([direct, transfer], speedy)?.id).toBe("direct");
    expect(costOf(transfer, speedy)).toBeLessThan(costOf(transfer, walking));
    expect(costOf(direct, walking)).toBeGreaterThan(costOf(direct, speedy));
  });

  test("費用が同じときは到着の早い経路を選ぶ", () => {
    const early = candidate("early", {
      totalWalkingDistance: 0.1,
      rideMinutes: 30,
      arrival: "10:59:00",
    });
    const late = candidate("late", {
      totalWalkingDistance: 0,
      rideMinutes: 42,
      arrival: "11:00:00",
    });

    expect(costOf(early, walking)).toBeCloseTo(costOf(late, walking), 10);
    expect(chosen([late, early], walking)?.id).toBe("early");
  });

  test("費用と到着が同じときは徒歩距離の短い経路を選ぶ", () => {
    const longWalk = candidate("long-walk", {
      totalWalkingDistance: 0.35,
      rideMinutes: 5.8,
    });
    const shortWalk = candidate("short-walk", {
      totalWalkingDistance: 0.09,
      rideMinutes: 37,
    });

    expect(costOf(longWalk, walking)).toBeCloseTo(costOf(shortWalk, walking), 10);
    expect(chosen([longWalk, shortWalk], walking)?.id).toBe("short-walk");
  });

  test("候補が空ならundefinedを返す", () => {
    expect(selectBestRouteCandidate([], walking)).toBeUndefined();
  });
});

describe("到着時刻指定の比較", () => {
  const limit = "11:00:00";

  test("指定時刻までに着く候補だけを比較する", () => {
    const late = candidate("late", { arrival: "11:05:00", rideMinutes: 1 });
    const inTime = candidate("in-time", { arrival: "10:55:00" });

    expect(
      chosen([late, inTime], { ...arrivalMode, arrivalLimit: limit })?.id,
    ).toBe("in-time");
  });

  test("指定時刻を過ぎて着く候補しかないときは選ばない", () => {
    const late = candidate("late", { arrival: "11:05:00" });

    expect(
      chosen([late], { ...arrivalMode, arrivalLimit: limit }),
    ).toBeUndefined();
  });

  test("費用が同じなら、指定時刻までに着く遅い便を選ぶ", () => {
    const early = candidate("early", {
      departure: "15:35:00",
      arrival: "15:50:00",
      rideMinutes: 15,
    });
    const onTime = candidate("on-time", {
      departure: "17:45:00",
      arrival: "18:00:00",
      rideMinutes: 15,
    });

    expect(
      chosen([early, onTime], {
        ...arrivalMode,
        arrivalLimit: "18:00:00",
      })?.id,
    ).toBe("on-time");
  });

  test("到着時刻指定では最初の待ち分を費用に入れない", () => {
    const quick = candidate("quick", { rideMinutes: 30 });
    const waiting = candidate("waiting", {
      firstWaitMinutes: 25,
      rideMinutes: 10,
    });

    expect(chosen([quick, waiting], walking)?.id).toBe("quick");
    expect(chosen([quick, waiting], arrivalMode)?.id).toBe("waiting");
  });

  test("経路候補の費用は到着時刻指定でも同じ式で求める", () => {
    const item = candidate("item", { firstWaitMinutes: 12, transfers: 1 });

    expect(routeCandidateCost(item, walking)).toBeCloseTo(
      routeCandidateCost(item, arrivalMode) + 12,
      10,
    );
  });
});
