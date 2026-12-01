/** @jest-environment node */

import { RUBY_READINGS, rubySegments, stripRuby } from "../ruby";

describe("rubySegments", () => {
  it("固定の文言を読みの区間へ分ける", () => {
    const segments = rubySegments("出発地 千代田区営東松下町住宅");

    expect(segments[0]).toEqual({ text: "出発地", ruby: "しゅっぱつち" });
    expect(segments.map((segment) => segment.text).join("")).toBe(
      "出発地 千代田区営東松下町住宅",
    );
  });

  it("地名には読みを付けない。情報源の表記をそのまま置く", () => {
    const segments = rubySegments("千代田区営東松下町住宅");

    expect(segments.every((segment) => segment.ruby === undefined)).toBe(true);
  });

  it("長い語を先に照合する", () => {
    const segments = rubySegments("乗り換え");

    expect(segments).toEqual([{ text: "乗り換え", ruby: "のりかえ" }]);
  });

  it("読みを持たない字は1つの区間にまとめる", () => {
    const segments = rubySegments(" から ");

    expect(segments).toHaveLength(1);
    expect(segments[0]).toEqual({ text: " から " });
  });

  it("空の文は空の一覧を返す", () => {
    expect(rubySegments("")).toEqual([]);
  });
});

describe("stripRuby", () => {
  it("ルビを外すと元の文に戻る", () => {
    const text = "出発地 千代田区営東松下町住宅 から 乗車 東日本銀行神田支店";
    expect(stripRuby(text)).toBe(text);
  });
});

describe("RUBY_READINGS", () => {
  it("読みはひらがなだけで書く", () => {
    for (const [term, reading] of Object.entries(RUBY_READINGS)) {
      expect(term).not.toBe("");
      expect(reading).toMatch(/^[\u3041-\u3096ー]+$/u);
    }
  });
});
