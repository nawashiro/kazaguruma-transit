import { buildRoutePdfRequest } from "../request-builder";
import type { PostWithStats } from "@/types/discussion";

const STOP = { stopId: "origin", stopName: "出発", distance: 100 };
const ROUTE = {
  routeId: "r1",
  routeName: "ルート1",
  routeShortName: "R1",
  routeLongName: "ルート1",
  routeColor: "#111111",
  routeTextColor: "#ffffff",
};

describe("経路の紙面の要求の組み立て", () => {
  it("必須の項目と任意の項目をGeneratePdfRequestの形で返す", () => {
    const memo = new Map<string, PostWithStats>([
      [
        "出発",
        {
          id: "m1",
          content: "メモ",
          busStopTag: "出発",
          evaluationStats: { positive: 1, negative: 0, total: 1, score: 1 },
        } as PostWithStats,
      ],
    ]);

    const request = buildRoutePdfRequest({
      originStop: STOP,
      destinationStop: { stopId: "destination", stopName: "到着", distance: 200 },
      routes: [ROUTE],
      type: "direct",
      transfers: 0,
      originLat: 35.68,
      originLng: 139.76,
      destLat: 35.69,
      destLng: 139.75,
      selectedDateTime: "2026-12-01T09:07",
      walkPaths: { originToStop: [[139.76, 35.68]] },
      memoData: memo,
      originPlace: { role: "origin", label: "出発地", address: "千代田区一番町1番" },
      destinationPlace: { role: "destination", label: "千代田区役所" },
      originWalkMeters: 320,
      destinationWalkMeters: 240,
      originWalkHasSteps: true,
      destinationWalkHasSteps: false,
      originWalkHasSteepSlope: false,
      destinationWalkHasSteepSlope: true,
    });

    expect(request).toEqual({
      originStop: STOP,
      destinationStop: { stopId: "destination", stopName: "到着", distance: 200 },
      routes: [ROUTE],
      type: "direct",
      transfers: 0,
      originLat: 35.68,
      originLng: 139.76,
      destLat: 35.69,
      destLng: 139.75,
      selectedDateTime: "2026-12-01T09:07",
      walkPaths: { originToStop: [[139.76, 35.68]] },
      memoData: {
        出発: {
          id: "m1",
          content: "メモ",
          busStopTag: "出発",
          evaluationStats: { positiveCount: 1, negativeCount: 0, score: 1 },
        },
      },
      originPlace: { role: "origin", label: "出発地", address: "千代田区一番町1番" },
      destinationPlace: { role: "destination", label: "千代田区役所" },
      originWalkMeters: 320,
      destinationWalkMeters: 240,
      originWalkHasSteps: true,
      destinationWalkHasSteps: false,
      originWalkHasSteepSlope: false,
      destinationWalkHasSteepSlope: true,
    });
  });

  it("省略した任意の項目を持たない", () => {
    const request = buildRoutePdfRequest({
      originStop: STOP,
      destinationStop: { stopId: "destination", stopName: "到着", distance: 200 },
      routes: [],
      type: "none",
      transfers: 0,
    });

    expect(request).toEqual({
      originStop: STOP,
      destinationStop: { stopId: "destination", stopName: "到着", distance: 200 },
      routes: [],
      type: "none",
      transfers: 0,
    });
    for (const key of [
      "originLat",
      "walkPaths",
      "memoData",
      "originPlace",
      "destinationPlace",
      "originWalkMeters",
      "originWalkHasSteps",
    ] as const) {
      expect(key in request).toBe(false);
    }
  });

  it("webの地点表記のroleをそのまま保つ", () => {
    const request = buildRoutePdfRequest({
      originStop: STOP,
      destinationStop: { stopId: "destination", stopName: "到着", distance: 200 },
      routes: [],
      type: "none",
      transfers: 0,
      originPlace: { role: "origin", label: "出発地", labelFromLocationIndex: true },
    });

    expect(request.originPlace).toEqual(
      expect.objectContaining({
        role: "origin",
        label: "出発地",
        labelFromLocationIndex: true,
      }),
    );
  });
});
