/** @jest-environment node */

import { annotateRuby } from "@/lib/ruby/annotate";
import { RUBY_OVERRIDES } from "@/lib/ruby/overrides";
import {
  rubySegments,
  stripRuby,
  withoutRuby,
} from "../ruby";

describe("rubySegments", () => {
  it("固定の文言を読みの区間へ分ける", () => {
    const segments = rubySegments("出発地 千代田区営東松下町住宅");

    expect(segments[0]).toEqual({ text: "出発地", ruby: "しゅっぱつち" });
    expect(segments.map((segment) => segment.text).join("")).toBe(
      "出発地 千代田区営東松下町住宅",
    );
  });

  it("地名でも辞書の語には読みを添える", () => {
    const readings = rubySegments("千代田区営東松下町住宅")
      .filter((segment) => segment.ruby !== undefined)
      .map((segment) => segment.ruby);

    expect(readings).toContain("ちよだ");
    expect(readings).toContain("ひがしまつしたちょう");
  });

  it("目印で囲んだ区間には読みを添えない", () => {
    const segments = rubySegments(withoutRuby("千代田区営東松下町住宅"));

    expect(segments).toEqual([{ text: "千代田区営東松下町住宅" }]);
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
      { text: "最寄", ruby: "もよ" },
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

  it("数字と時刻には読みを添えない", () => {
    expect(rubySegments("9時49分 2026年12月26日")).toEqual([
      { text: "9時49分 2026年12月26日" },
    ]);
  });

  it("空の文は空の一覧を返す", () => {
    expect(rubySegments("")).toEqual([]);
  });
});

describe("画面と紙面の読み", () => {
  it.each([
    "出発地 千代田区役所",
    "乗車停留所 麹町出張所",
    "最寄りのバス停",
    "徒歩距離 道のり",
    "区内中 街区",
    "9時49分 2026年12月26日",
  ])("%s の読みが画面と一致する", (text) => {
    const web = annotateRuby(text)
      .filter((run) => run.reading !== undefined)
      .map((run) => [run.text, run.reading]);
    const paper = rubySegments(text)
      .filter((segment) => segment.ruby !== undefined)
      .map((segment) => [segment.text, segment.ruby]);

    expect(paper).toEqual(web);
  });
});

describe("stripRuby", () => {
  it("ルビを外すと元の文に戻る", () => {
    const text = "出発地 千代田区営東松下町住宅 から 乗車 東日本銀行神田支店";
    expect(stripRuby(text)).toBe(text);
  });

  it("ルビを振らない区間の目印も残さない", () => {
    expect(stripRuby(withoutRuby("千代田区営東松下町住宅"))).toBe(
      "千代田区営東松下町住宅",
    );
  });
});

describe("上書き辞書の区間", () => {
  it("読みはひらがなだけで書く", () => {
    for (const [surface, reading] of Object.entries(RUBY_OVERRIDES)) {
      const runs =
        typeof reading === "string"
          ? [{ text: surface, reading }]
          : reading;
      expect(runs.map((run) => run.text).join("")).toBe(surface);
      for (const run of runs) {
        if (run.reading === undefined) continue;
        expect(run.reading).toMatch(/^[\u3041-\u3096ー]+$/u);
      }
    }
  });

  it("区間は空にしない", () => {
    for (const reading of Object.values(RUBY_OVERRIDES)) {
      if (typeof reading === "string") continue;
      for (const run of reading) {
        expect(run.text).not.toBe("");
      }
    }
  });
});
