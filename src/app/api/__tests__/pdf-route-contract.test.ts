import { describe, expect, it } from "@jest/globals";

import type { GeneratePdfRequest } from "@/lib/pdf/request";
import { formatSheetDate, formatSheetTime } from "@/lib/pdf/request";

/**
 * PDF生成の入力契約。経路の意味を持つ項目は必須で、地点の表記や徒歩の
 * 折れ線は任意。経路検索の結果から組み立てる形を写す。
 */
describe("PDF route input contract", () => {
  it("経路の意味を持つ項目を必須にし、任意の項目を欠いても受け付けられる", () => {
    const request: GeneratePdfRequest = {
      originStop: { stopId: "origin", stopName: "出発", distance: 0 },
      destinationStop: { stopId: "destination", stopName: "到着", distance: 0 },
      routes: [],
      type: "none",
      transfers: 0,
    };

    expect(request.originStop.stopId).toBe("origin");
    expect(request.type).toBe("none");
    expect(request.walkPaths).toBeUndefined();
    expect(request.memoData).toBeUndefined();
  });

  it("徒歩区間の折れ線を任意の項目として受け付ける", () => {
    const request: GeneratePdfRequest = {
      originStop: { stopId: "origin", stopName: "出発", distance: 100 },
      destinationStop: { stopId: "destination", stopName: "到着", distance: 100 },
      routes: [
        {
          routeId: "000001",
          routeName: "麹町ルート",
          routeShortName: "",
          routeLongName: "麹町ルート",
          routeColor: "#000000",
          routeTextColor: "#ffffff",
        },
      ],
      type: "direct",
      transfers: 0,
      walkPaths: {
        originToStop: [
          [139.7499, 35.6901],
          [139.7532, 35.6941],
        ],
        stopToDestination: [
          [139.7559, 35.6925],
          [139.7599, 35.6999],
        ],
      },
    };

    expect(request.walkPaths?.originToStop).toHaveLength(2);
    expect(request.walkPaths?.stopToDestination).toHaveLength(2);
  });

  it("地点の表記と徒歩の距離を任意の項目として受け付ける", () => {
    const request: GeneratePdfRequest = {
      originStop: { stopId: "origin", stopName: "出発", distance: 100 },
      destinationStop: { stopId: "destination", stopName: "到着", distance: 100 },
      routes: [],
      type: "none",
      transfers: 0,
      originPlace: { label: "一番町1-2", address: "千代田区一番町1-2" },
      destinationPlace: { label: "千代田区役所" },
      originWalkMeters: 320,
      destinationWalkMeters: 240,
      originWalkHasSteps: true,
      destinationWalkHasSteepSlope: true,
    };

    expect(request.originPlace?.address).toBe("千代田区一番町1-2");
    expect(request.originWalkMeters).toBe(320);
    expect(request.originWalkHasSteps).toBe(true);
  });
});

describe("PDFの要求の形", () => {
  type HasToiletRequestKey = "toilets" extends keyof GeneratePdfRequest
    ? true
    : false;

  it("トイレの情報を要求の項目に足さない", () => {
    const hasToiletRequestKey: HasToiletRequestKey = false;

    expect(hasToiletRequestKey).toBe(false);
  });
});

describe("紙面の表記", () => {
  it("日付を和文で組む", () => {
    expect(formatSheetDate("2026-12-01T08:00")).toBe("2026年12月1日（火）");
  });

  it("時刻から秒を落とし、時と分を漢字で組む", () => {
    expect(formatSheetTime("08:45:00")).toBe("8時45分");
  });
});
