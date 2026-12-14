import { annotateRuby } from "../annotate";

const READINGS = {
  神田: "かんだ",
  神保町: "じんぼうちょう",
  丁目: "ちょうめ",
  遠い: "とおい",
  東京: "とうきょう",
  時間: "じかん",
};

describe("annotateRuby", () => {
  it("辞書の語を最長一致で区切る", () => {
    expect(annotateRuby("神田神保町一丁目", READINGS, {})).toEqual([
      { text: "神田", reading: "かんだ" },
      { text: "神保町", reading: "じんぼうちょう" },
      { text: "一" },
      { text: "丁目", reading: "ちょうめ" },
    ]);
  });

  it("より長い語を優先する", () => {
    expect(
      annotateRuby("東京駅", { 東京: "とうきょう", 東京駅: "とうきょうえき" }, {}),
    ).toEqual([{ text: "東京駅", reading: "とうきょうえき" }]);
  });

  it("末尾の送り仮名をルビの外へ出す", () => {
    expect(annotateRuby("遠い", READINGS, {})).toEqual([
      { text: "遠", reading: "とお" },
      { text: "い" },
    ]);
  });

  it("辞書にない文字は素の文字としてまとめる", () => {
    expect(annotateRuby("営業時間", {}, {})).toEqual([{ text: "営業時間" }]);
    expect(annotateRuby("あ営業時間", READINGS, {})).toEqual([
      { text: "あ営業" },
      { text: "時間", reading: "じかん" },
    ]);
  });

  it("数字だけの文字にはルビを付けない", () => {
    expect(annotateRuby("9時49分", READINGS, {})).toEqual([{ text: "9時49分" }]);
  });

  it("空の文字列は区間を持たない", () => {
    expect(annotateRuby("", READINGS, {})).toEqual([]);
  });

  it("上書きが区間を指定した語はその区間で組む", () => {
    expect(
      annotateRuby(
        "ここで乗り換え",
        {
          乗り換え: [
            { text: "乗", reading: "の" },
            { text: "り" },
            { text: "換", reading: "か" },
            { text: "え" },
          ],
        },
        {},
      ),
    ).toEqual([
      { text: "ここで" },
      { text: "乗", reading: "の" },
      { text: "り" },
      { text: "換", reading: "か" },
      { text: "え" },
    ]);
  });

  it("末尾の送り仮名が続いても漢字の部分にだけルビを振る", () => {
    expect(annotateRuby("道のり", { 道のり: "みちのり" }, {})).toEqual([
      { text: "道", reading: "みち" },
      { text: "のり" },
    ]);
  });

  it("送り仮名が漢字に挟まる語は語全体のルビになる", () => {
    expect(annotateRuby("乗り換え", { 乗り換え: "のりかえ" }, {})).toEqual([
      { text: "乗り換え", reading: "のりかえ" },
    ]);
  });
});

describe("annotateRuby の上書きの優先", () => {
  it("生成した辞書の長い語より、位置の手前にある上書きの語を優先する", () => {
    expect(
      annotateRuby(
        "千代田区神田岩本町2番",
        { 千代田: "ちよだ", 神田岩本: "かんだいわもと" },
        { 岩本町: "いわもとちょう" },
      ),
    ).toEqual([
      { text: "千代田", reading: "ちよだ" },
      { text: "区神田" },
      { text: "岩本町", reading: "いわもとちょう" },
      { text: "2番" },
    ]);
  });
});
