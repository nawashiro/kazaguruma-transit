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

    expect(segments.map((segment) => segment.text).join("")).toBe("乗り換え");
    expect(segments.filter((segment) => segment.ruby !== undefined)).toEqual([
      { text: "乗", ruby: "の" },
      { text: "換", ruby: "か" },
    ]);
  });

  it("送り仮名を読みに含めず、漢字の部分だけに振る", () => {
    const segments = rubySegments("遠い");

    expect(segments).toEqual([
      { text: "遠", ruby: "とお" },
      { text: "い" },
    ]);
  });

  it("2つの漢字の間に送り仮名があれば、漢字ごとに振る", () => {
    const segments = rubySegments("ここで乗り換え");

    expect(segments).toEqual([
      { text: "ここで" },
      { text: "乗", ruby: "の" },
      { text: "り" },
      { text: "換", ruby: "か" },
      { text: "え" },
    ]);
  });

  it("読みを持たない字は1つの区間にまとめる", () => {
    const segments = rubySegments(" から ");

    expect(segments).toHaveLength(1);
    expect(segments[0]).toEqual({ text: " から " });
  });

  it("最寄りのバス停の見出しの語に読みを添える", () => {
    const segments = rubySegments("最寄りのバス停");

    expect(segments).toEqual([
      { text: "最", ruby: "も" },
      { text: "寄", ruby: "よ" },
      { text: "りのバス" },
      { text: "停", ruby: "てい" },
    ]);
    expect(segments.map((segment) => segment.text).join("")).toBe(
      "最寄りのバス停",
    );
  });

  it("印刷と障害と経路にも読みを添える", () => {
    const readings = rubySegments("印刷する 障害 経路")
      .filter((segment) => segment.ruby !== undefined)
      .map((segment) => segment.ruby);

    expect(readings).toEqual(["いんさつ", "しょうがい", "けいろ"]);
  });

  it("紙面の欄の見出しの語に読みを添える", () => {
    const segments = rubySegments("徒歩距離 道のり");

    expect(segments.filter((segment) => segment.ruby !== undefined)).toEqual([
      { text: "徒歩", ruby: "とほ" },
      { text: "距離", ruby: "きょり" },
      { text: "道", ruby: "みち" },
    ]);
    expect(segments.map((segment) => segment.text).join("")).toBe(
      "徒歩距離 道のり",
    );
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
    for (const [term, runs] of Object.entries(RUBY_READINGS)) {
      expect(term).not.toBe("");
      expect(runs.map((run) => run.text).join("")).toBe(term);
      for (const run of runs) {
        if (run.reading === undefined) {
          continue;
        }
        expect(run.reading).toMatch(/^[\u3041-\u3096ー]+$/u);
      }
    }
  });

  it("読みを持つ区間が1つ以上ある", () => {
    for (const runs of Object.values(RUBY_READINGS)) {
      expect(runs.some((run) => run.reading !== undefined)).toBe(true);
    }
  });

  it("区間は空にしない", () => {
    for (const runs of Object.values(RUBY_READINGS)) {
      for (const run of runs) {
        expect(run.text).not.toBe("");
      }
    }
  });
});
