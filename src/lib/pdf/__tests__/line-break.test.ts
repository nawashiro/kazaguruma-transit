/** @jest-environment node */

import {
  FORBIDDEN_LINE_START,
  FORBIDDEN_LINE_END,
  breakLines,
  type LineUnit,
} from "../line-break";

/** 幅1の等幅フォントとみなす。 */
const monospace = (character: string) => (character === " " ? 0.5 : 1);
const unitsOf = (text: string): LineUnit[] =>
  [...text].map((character) => ({ text: character, width: monospace(character) }));
const breakText = (text: string, maxWidth: number): string[] =>
  breakLines(unitsOf(text), maxWidth).map((line) =>
    line.map((unit) => unit.text).join(""),
  );
const widthOf = (line: ReadonlyArray<LineUnit>) =>
  line.reduce((total, unit) => total + unit.width, 0);

describe("禁則の文字", () => {
  it("句読点と閉じ括弧を行頭に置かない集合を持つ", () => {
    for (const character of ["、", "。", "」", "）", "！", "？", "，", "．"]) {
      expect(FORBIDDEN_LINE_START.has(character)).toBe(true);
    }
  });

  it("開き括弧を行末に置かない集合を持つ", () => {
    for (const character of ["「", "（", "『", "【"]) {
      expect(FORBIDDEN_LINE_END.has(character)).toBe(true);
    }
  });
});

describe("breakLines", () => {
  it("収まる幅なら1行にする", () => {
    expect(breakText("麹町出張所", 10)).toEqual(["麹町出張所"]);
  });

  it("幅を超えるところで折る", () => {
    expect(breakText("あいうえおかきくけこ", 5)).toEqual([
      "あいうえお",
      "かきくけこ",
    ]);
  });

  it("折り返した結果を連結すると元の文に戻る", () => {
    const samples = [
      "出発地から麹町出張所まで徒歩5分です。「区役所」まで、乗り換えがあります。",
      "あいうえお、かきくけこ。さしすせそ」たちつてと）なにぬねの",
      "（注）階段があります。「注意」を読んでください。",
      "Chiyoda community bus route from Kojimachi to the ward office",
    ];
    for (const sample of samples) {
      expect(breakText(sample, 7).join("")).toBe(sample);
    }
  });

  it("どの行も、行頭に句読点と閉じ括弧を置かない", () => {
    const text = "あいうえお、かきくけこ。さしすせそ」たちつてと）なにぬねの";
    for (const width of [3, 4, 5, 6, 8]) {
      for (const line of breakText(text, width)) {
        expect(FORBIDDEN_LINE_START.has(line[0])).toBe(false);
      }
    }
  });

  it("どの行も、行末に開き括弧を残さない", () => {
    const text = "あいうえお「きくけこ（さしすせそ『たちつてと』）";
    for (const width of [3, 4, 5, 6, 8]) {
      for (const line of breakText(text, width)) {
        expect(FORBIDDEN_LINE_END.has(line[line.length - 1])).toBe(false);
      }
    }
  });

  it("禁則を守るために、与えた幅を超える行を作らない", () => {
    const text = "あいうえお、かきくけこ。さしすせそ」たちつてと）なにぬねの";
    for (const width of [4, 5, 6, 8]) {
      for (const line of breakLines(unitsOf(text), width)) {
        expect(widthOf(line)).toBeLessThanOrEqual(width);
      }
    }
  });

  it("1文字しか入らない幅では、文字を落とさずに溢れさせる", () => {
    expect(breakText("あ「い", 1).join("")).toBe("あ「い");
  });

  it("空白の位置で折る", () => {
    const lines = breakText("Chiyoda community bus", 10);
    expect(lines[0].trimEnd()).toBe("Chiyoda");
    expect(lines.join("")).toBe("Chiyoda community bus");
  });

  it("行が空にならない", () => {
    for (const line of breakLines(unitsOf("あ".repeat(40)), 3)) {
      expect(line.length).toBeGreaterThan(0);
    }
  });

  it("空の文字列には行を返さない", () => {
    expect(breakLines([], 10)).toEqual([]);
  });

  it("改行文字は行の区切りとして扱う", () => {
    expect(breakText("麹町\n区役所", 10)).toEqual(["麹町", "区役所"]);
  });

  it("幅が0以下なら1単位ずつに折る", () => {
    expect(breakText("あいう", 0)).toEqual(["あ", "い", "う"]);
  });

  it("単位の幅の合計で折り返す", () => {
    const units: LineUnit[] = [
      { text: "あ", width: 2 },
      { text: "い", width: 2 },
      { text: "う", width: 2 },
    ];

    expect(
      breakLines(units, 4).map((line) => line.map((unit) => unit.text).join("")),
    ).toEqual(["あい", "う"]);
  });

  it("ルビを持つ単位を分割しない", () => {
    const ruby: LineUnit = { text: "東松下町", width: 6 };
    const units: LineUnit[] = [
      { text: "あ", width: 1 },
      ruby,
      { text: "い", width: 1 },
    ];

    const lines = breakLines(units, 5);

    expect(lines.map((line) => line.map((unit) => unit.text).join(""))).toEqual([
      "あ",
      "東松下町",
      "い",
    ]);
    expect(lines[1]).toEqual([ruby]);
  });

  it("1つの単位が幅を超えても、その単位を落とさない", () => {
    const units: LineUnit[] = [{ text: "東松下町", width: 6 }];

    expect(breakLines(units, 5)).toEqual([units]);
  });
});
