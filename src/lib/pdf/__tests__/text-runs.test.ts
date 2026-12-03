/** @jest-environment node */

import { splitRuns } from "../text-runs";

/** 主書体が持つ文字。喱と숙소とệだけを持たない。 */
const PRIMARY = new Set([..."東京大王比內雞親子丼あいう、。"]);
/** 副書体が持つ文字。 */
const FALLBACK = new Set([..."東京大王比內雞あいう、。喱숙소ệ"]);

const primaryHas = (character: string) => PRIMARY.has(character);
const fallbackHas = (character: string) => FALLBACK.has(character);

describe("splitRuns", () => {
  it("すべて主書体で描けるなら1つの連なりにする", () => {
    expect(splitRuns("麹町出張所", primaryHas, fallbackHas)).toEqual([
      { font: "primary", text: "麹町出張所" },
    ]);
  });

  it("主書体に字形がない文字だけ副書体へ回す", () => {
    expect(splitRuns("喱숙소", primaryHas, fallbackHas)).toEqual([
      { font: "fallback", text: "喱숙소" },
    ]);
  });

  it("書体が変わる位置で連なりを分ける", () => {
    expect(splitRuns("東京喱大王", primaryHas, fallbackHas)).toEqual([
      { font: "primary", text: "東京" },
      { font: "fallback", text: "喱" },
      { font: "primary", text: "大王" },
    ]);
  });

  it("連続する同じ書体を1つにまとめる", () => {
    expect(splitRuns("東京喱喱大王", primaryHas, fallbackHas)).toEqual([
      { font: "primary", text: "東京" },
      { font: "fallback", text: "喱喱" },
      { font: "primary", text: "大王" },
    ]);
  });

  it("どちらの書体にも字形がなければ主書体で組む", () => {
    expect(splitRuns("あ丼い", primaryHas, fallbackHas)).toEqual([
      { font: "primary", text: "あ丼い" },
    ]);
  });

  it("空の文字列には連なりを返さない", () => {
    expect(splitRuns("", primaryHas, fallbackHas)).toEqual([]);
  });

  it("連なりを連結すると元の文字列に戻る", () => {
    const text = "比內雞親子丼と東京喱大王、숙소、Tiệm đã mua laptop。";
    const runs = splitRuns(text, primaryHas, fallbackHas);
    expect(runs.map((run) => run.text).join("")).toBe(text);
  });
});
