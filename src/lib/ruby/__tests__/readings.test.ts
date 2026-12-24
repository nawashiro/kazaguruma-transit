import { annotateRuby } from "../annotate";
import { RUBY_OVERRIDES } from "../overrides";
import generated from "../readings.generated.json";

function readingsOf(text: string): string[] {
  return annotateRuby(text).map((run) =>
    run.reading === undefined ? run.text : `${run.text}(${run.reading})`,
  );
}

describe("同梱する読み辞書", () => {
  it("上書きの語を1語として読む", () => {
    expect(readingsOf("千代田区神保町出張所・区民館")).toContain(
      "神保町(じんぼうちょう)",
    );
  });

  it("連続した語を1語として扱う", () => {
    expect(readingsOf("神田神保町一丁目")).toEqual([
      "神田(かんだ)",
      "神保町(じんぼうちょう)",
      "一",
      "丁目(ちょうめ)",
    ]);
  });

  it("施設名の内側の語を読む", () => {
    expect(readingsOf("岩本町ほほえみプラザ")).toEqual([
      "岩本町(いわもとちょう)",
      "ほほえみプラザ",
    ]);
  });

  it("漢字2字の語を読む", () => {
    expect(readingsOf("九段教会")).toContain("九段(くだん)");
  });

  it("停留所名と路線名を辞書で読む", () => {
    expect(readingsOf("飯田橋清掃車庫")).toEqual([
      "飯田橋清掃車庫(いいだばしせいそうしゃこ)",
    ]);
    expect(readingsOf("麹町ルート")).toEqual(["麹町(こうじまち)", "ルート"]);
  });

  it("停留所名の末尾と行き先を読む", () => {
    expect(readingsOf("九段上")).toEqual(["九段(くだん)", "上(うえ)"]);
    expect(readingsOf("九段下")).toEqual(["九段(くだん)", "下(した)"]);
    expect(readingsOf("九段さくら館")).toEqual([
      "九段(くだん)",
      "さくら",
      "館(かん)",
    ]);
    expect(readingsOf("神保町交差点北")).toEqual([
      "神保町(じんぼうちょう)",
      "交差点(こうさてん)",
      "北(きた)",
    ]);
    expect(readingsOf("ワテラス前")).toEqual(["ワテラス", "前(まえ)"]);
    expect(readingsOf("神保町交番前")).toEqual([
      "神保町(じんぼうちょう)",
      "交番(こうばん)",
      "前(まえ)",
    ]);
    expect(readingsOf("須田町(秋葉原駅行き)")).toEqual([
      "須田町(すだちょう)",
      "(",
      "秋葉原(あきはばら)",
      "駅(えき)",
      "行(い)",
      "き)",
    ]);
    expect(readingsOf("須田町(神田駅行き)")).toEqual([
      "須田町(すだちょう)",
      "(",
      "神田(かんだ)",
      "駅(えき)",
      "行(い)",
      "き)",
    ]);
  });

  it("案内ページの誤読を上書きで直す", () => {
    expect(readingsOf("低床")).toEqual(["低床(ていしょう)"]);
    expect(readingsOf("町名")).toEqual(["町名(ちょうめい)"]);
    expect(readingsOf("区内中")).toEqual(["区内中(くないじゅう)"]);
    expect(readingsOf("街区")).toEqual(["街区(がいく)"]);
    expect(readingsOf("移動")).toEqual(["移動(いどう)"]);
  });

  it("数詞にはルビを付けない", () => {
    expect(readingsOf("10月25日")).toEqual(["10月25日"]);
    expect(readingsOf("9時49分")).toEqual(["9時49分"]);
    expect(readingsOf("2026年12月26日")).toEqual(["2026年12月26日"]);
  });

  it("送り仮名を挟む語は区間で組む", () => {
    expect(readingsOf("ここで乗り換え")).toEqual([
      "ここで",
      "乗(の)",
      "り",
      "換(か)",
      "え",
    ]);
    expect(readingsOf("道のり")).toEqual(["道(みち)", "のり"]);
  });

  it("自動で読めない固有名詞を上書きで読む", () => {
    expect(readingsOf("於玉湯")).toEqual(["於(お)", "玉湯(たまゆ)"]);
    expect(readingsOf("遊就館")).toEqual(["遊就館(ゆうしゅうかん)"]);
    expect(readingsOf("梅の湯")).toEqual(["梅(うめ)", "の", "湯(ゆ)"]);
  });

  it("長い上書きが短い上書きに分断されない", () => {
    expect(readingsOf("出発地点")).toEqual(["出発地点(しゅっぱつちてん)"]);
    expect(readingsOf("目的地点")).toEqual(["目的地点(もくてきちてん)"]);
  });

  it("並べ替えの替をかと読む", () => {
    expect(readingsOf("並べ替え")).toEqual([
      "並(なら)",
      "べ",
      "替(か)",
      "え",
    ]);
  });

  it("上書きに数字を含む表記を登録しない", () => {
    for (const surface of Object.keys(RUBY_OVERRIDES)) {
      expect(surface).not.toMatch(/[0-9０-９]/u);
    }
  });

  it("生成物に数字を含む語と1文字の語を残さない", () => {
    for (const surface of Object.keys(generated)) {
      expect(surface).not.toMatch(/[0-9０-９]/u);
      expect([...surface].length).toBeGreaterThan(1);
    }
  });

  it("上書きは辞書の語として解決できる", () => {
    for (const surface of Object.keys(RUBY_OVERRIDES)) {
      expect(annotateRuby(surface).some((run) => run.reading !== undefined)).toBe(
        true,
      );
    }
  });
});
