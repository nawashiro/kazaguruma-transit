import { directWalkSuggestion } from "../direct-walk";

function suggestion(
  walkMeters: number,
  transitMinutes: number,
) {
  return directWalkSuggestion({ walkMeters, transitMinutes });
}

describe("徒歩の提案の判定", () => {
  it.each([
    ["上限ちょうどで節約が足りる", 750, 28, true],
    ["上限を1メートル超える", 751, 40, false],
    ["上限より内側", 700, 29, true],
    ["同じ徒歩距離でもバスが早ければ出さない", 700, 21, false],
  ])("%s", (_label, walkMeters, transitMinutes, expected) => {
    expect(suggestion(walkMeters, transitMinutes) !== null).toBe(expected);
  });

  it("節約が5分ちょうどなら出す", () => {
    expect(suggestion(600, 23)).toEqual({
      walkMinutes: 18,
      walkMeters: 600,
    });
  });

  it("節約が5分に満たなければ出さない", () => {
    expect(suggestion(500, 19)).toBeNull();
  });

  it("徒歩所要時間の端数を切り上げて比べる", () => {
    expect(suggestion(735, 28)).toEqual({
      walkMinutes: 23,
      walkMeters: 735,
    });
    expect(suggestion(735, 27)).toBeNull();
  });

  it("徒歩距離が0メートルなら出さない", () => {
    expect(suggestion(0, 30)).toBeNull();
  });

  it("バスのほうが早ければ出さない", () => {
    expect(suggestion(590, 7)).toBeNull();
  });

  it("徒歩距離や所要時間が数値でなければ出さない", () => {
    expect(suggestion(Number.NaN, 30)).toBeNull();
    expect(suggestion(600, Number.POSITIVE_INFINITY)).toBeNull();
  });
});
