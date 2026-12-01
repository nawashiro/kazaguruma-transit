/** @jest-environment node */

import {
  FORBIDDEN_LINE_START,
  FORBIDDEN_LINE_END,
  breakLines,
} from "../line-break";

/** 幅1の等幅フォントとみなす。 */
const monospace = (character: string) => (character === " " ? 0.5 : 1);
const widthOf = (line: string) =>
  [...line].reduce((total, character) => total + monospace(character), 0);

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
    expect(breakLines("麹町出張所", 10, monospace)).toEqual(["麹町出張所"]);
  });

  it("幅を超えるところで折る", () => {
    expect(breakLines("あいうえおかきくけこ", 5, monospace)).toEqual([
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
      const lines = breakLines(sample, 7, monospace);
      expect(lines.join("")).toBe(sample);
    }
  });

  it("どの行も、行頭に句読点と閉じ括弧を置かない", () => {
    const text = "あいうえお、かきくけこ。さしすせそ」たちつてと）なにぬねの";
    for (const width of [3, 4, 5, 6, 8]) {
      const lines = breakLines(text, width, monospace);
      for (const line of lines) {
        expect(FORBIDDEN_LINE_START.has(line[0])).toBe(false);
      }
    }
  });

  it("どの行も、行末に開き括弧を残さない", () => {
    const text = "あいうえお「きくけこ（さしすせそ『たちつてと』）";
    for (const width of [3, 4, 5, 6, 8]) {
      const lines = breakLines(text, width, monospace);
      for (const line of lines) {
        expect(FORBIDDEN_LINE_END.has(line[line.length - 1])).toBe(false);
      }
    }
  });

  it("禁則を守るために、与えた幅を超える行を作らない", () => {
    const text = "あいうえお、かきくけこ。さしすせそ」たちつてと）なにぬねの";
    for (const width of [4, 5, 6, 8]) {
      const lines = breakLines(text, width, monospace);
      for (const line of lines) {
        expect(widthOf(line)).toBeLessThanOrEqual(width);
      }
    }
  });

  it("1文字しか入らない幅では、文字を落とさずに溢れさせる", () => {
    const lines = breakLines("あ「い", 1, monospace);
    expect(lines.join("")).toBe("あ「い");
  });

  it("空白の位置で折る", () => {
    const lines = breakLines("Chiyoda community bus", 10, monospace);
    expect(lines[0].trimEnd()).toBe("Chiyoda");
    expect(lines.join("")).toBe("Chiyoda community bus");
  });

  it("行が空にならない", () => {
    const lines = breakLines("あ".repeat(40), 3, monospace);
    for (const line of lines) {
      expect(line.length).toBeGreaterThan(0);
    }
  });

  it("空の文字列には行を返さない", () => {
    expect(breakLines("", 10, monospace)).toEqual([]);
  });

  it("改行文字は行の区切りとして扱う", () => {
    expect(breakLines("麹町\n区役所", 10, monospace)).toEqual(["麹町", "区役所"]);
  });

  it("幅が0以下なら1文字ずつに折る", () => {
    expect(breakLines("あいう", 0, monospace)).toEqual(["あ", "い", "う"]);
  });
});
