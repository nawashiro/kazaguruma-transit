/** @jest-environment node */

jest.unmock("fs");

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { annotateRuby } from "../../src/lib/ruby/annotate";
import { uncoveredKanji } from "../../src/lib/ruby/coverage";
import {
  alignReading,
  collectGuideTexts,
  collectSourceStrings,
  collectTexts,
  readingsOfText,
} from "../lib/ruby-readings";

describe("alignReading", () => {
  it("漢字だけの語は1つの区間になる", () => {
    expect(alignReading("東京都", "とうきょうと")).toEqual([
      { text: "東京都", reading: "とうきょうと" },
    ]);
  });

  it("送り仮名を挟む語は漢字ごとの区間に分ける", () => {
    expect(alignReading("使い方", "つかいかた")).toEqual([
      { text: "使", reading: "つか" },
      { text: "い" },
      { text: "方", reading: "かた" },
    ]);
    expect(alignReading("読み込み", "よみこみ")).toEqual([
      { text: "読", reading: "よ" },
      { text: "み" },
      { text: "込", reading: "こ" },
      { text: "み" },
    ]);
  });

  it("末尾の送り仮名を区間の外へ出す", () => {
    expect(alignReading("遠い", "とおい")).toEqual([
      { text: "遠", reading: "とお" },
      { text: "い" },
    ]);
  });

  it("カタカナの部分を読みのひらがなと対応させる", () => {
    expect(alignReading("バス停", "ばすてい")).toEqual([
      { text: "バス" },
      { text: "停", reading: "てい" },
    ]);
  });

  it("読みと対応しない語は区間にしない", () => {
    expect(alignReading("見る", "みた")).toBeNull();
  });
});

describe("collectSourceStrings", () => {
  it("文字列リテラル・テンプレート・JSXテキストを集め、コメントと非表示文字を除く", () => {
    const source = [
      "// `コメント`は対象外",
      'const text = "表示する文字";',
      "const template = `徒歩${distance}m`;",
      "export function View() {",
      '  return <p aria-label="読み上げ名">本文<span aria-hidden="true">隠す</span><code>コード例</code><span className="sr-only">読み上げ専用</span></p>;',
      "}",
    ].join("\n");

    expect(collectSourceStrings(source, "fixture.tsx")).toEqual([
      "表示する文字",
      "徒歩",
      "本文",
    ]);
  });
});

describe("collectGuideTexts", () => {
  it("見出し・段落・リスト項目を表示する単位に分ける", () => {
    const markdown = [
      "---",
      "title: {風|かざ}ぐるま案内",
      "description: 移動を助ける",
      "---",
      "",
      "## 使いかた",
      "",
      "{風|かざ}ぐるまを使う。",
      "",
      "- 目的地を選ぶ",
      "- 出発地を選ぶ",
      "",
      "![経路の例](/images/route.gif)",
    ].join("\n");

    expect(collectGuideTexts(markdown, "fixture.md")).toEqual([
      "ぐるま案内",
      "移動を助ける",
      "使いかた",
      "ぐるまを使う。",
      "目的地を選ぶ",
      "出発地を選ぶ",
    ]);
  });
});

describe("readingsOfText", () => {
  it("連続する名詞を1語として登録する", async () => {
    const entries = await readingsOfText("障害者・高齢者・支援者");

    expect(entries["障害者"]).toBe("しょうがいしゃ");
    expect(entries["高齢者"]).toBe("こうれいしゃ");
    expect(entries["支援者"]).toBe("しえんしゃ");
  });

  it("送り仮名を挟む語を区間で登録する", async () => {
    const entries = await readingsOfText("使い方と読み込み");

    expect(entries["使い方"]).toEqual([
      { text: "使", reading: "つか" },
      { text: "い" },
      { text: "方", reading: "かた" },
    ]);
    expect(entries["読み込み"]).toEqual([
      { text: "読", reading: "よ" },
      { text: "み" },
      { text: "込", reading: "こ" },
      { text: "み" },
    ]);
  });

  it("1文字の語は登録しない", async () => {
    const entries = await readingsOfText("者・区・都");

    expect(entries).toEqual({});
  });

  it("数字を含む語は登録しない", async () => {
    const entries = await readingsOfText("10月25日");

    expect(entries).toEqual({});
  });
});

describe("複合語の生成", () => {
  it("かなだけの語と接尾辞を含む複合語を登録する", async () => {
    const entries = await readingsOfText("神田さくら館とニコライ堂");

    expect(entries["神田さくら館"]).toEqual([
      { text: "神田", reading: "かんだ" },
      { text: "さくら" },
      { text: "館", reading: "かん" },
    ]);
    expect(entries["ニコライ堂"]).toEqual([
      { text: "ニコライ" },
      { text: "堂", reading: "どう" },
    ]);
  });

  it("接頭辞を含む語を登録する", async () => {
    const entries = await readingsOfText("非対応と未対応と再読み込み");

    expect(entries["非対応"]).toBe("ひたいおう");
    expect(entries["未対応"]).toBe("みたいおう");
    expect(entries["再読み込み"]).toEqual([
      { text: "再読", reading: "さいよ" },
      { text: "み" },
      { text: "込", reading: "こ" },
      { text: "み" },
    ]);
  });
});

describe("画面に表示する文字の被覆", () => {
  function withoutReading(texts: readonly string[]): string[] {
    return texts.filter((text) => uncoveredKanji(text).length > 0);
  }

  it("施設名・地域名・カテゴリ名のすべての漢字に読みが付く", () => {
    const destinations = JSON.parse(
      readFileSync(
        path.join(process.cwd(), "data/destinations.json"),
        "utf8",
      ),
    ) as { places?: Array<{ name?: unknown }> };
    const artifact = JSON.parse(
      readFileSync(
        path.join(process.cwd(), "public/generated/location-data.json"),
        "utf8",
      ),
    ) as {
      sources?: {
        locations?: Array<{
          category?: unknown;
          locations?: Array<{ name?: unknown }>;
        }>;
        routeDestinations?: Array<{
          category?: unknown;
          locations?: Array<{ name?: unknown }>;
        }>;
      };
      derivedRegions?: Record<string, unknown>;
    };
    const names: string[] = [];

    for (const place of destinations.places ?? []) {
      if (typeof place.name === "string") names.push(place.name);
    }
    for (const categories of [
      artifact.sources?.locations,
      artifact.sources?.routeDestinations,
    ]) {
      for (const category of categories ?? []) {
        if (typeof category.category === "string") {
          names.push(category.category);
        }
        for (const location of category.locations ?? []) {
          if (typeof location.name === "string") names.push(location.name);
        }
      }
    }
    for (const name of Object.values(artifact.derivedRegions ?? {})) {
      if (typeof name === "string") names.push(name);
    }

    expect(withoutReading(names)).toEqual([]);
  });

  it("案内文の表示単位のすべての漢字に読みが付く", () => {
    const texts = ["usage.md", "beginners-guide.md"].flatMap((name) =>
      collectGuideTexts(
        readFileSync(path.join(process.cwd(), "content/guides", name), "utf8"),
        name,
      ),
    );

    expect(withoutReading(texts)).toEqual([]);
  });

  it("画面に表示する文言の漢字に読みが付く", () => {
    const texts = [
      "入口には段がなく、全部の部屋に段がありません。",
      "入口には最大7センチの1段の段差があります。ほとんどの部屋には段がありません。",
      "入口には段が1段から数段あり、部屋は車いす不可。",
      "出発地点",
      "目的地点",
      "千代田区の外の地点は経路を検索できません。住所か建物名で地点を選び直してください。",
      "徒歩経路の形が不正です",
      "投票データが空です",
      "投票行列が空です",
      "投票行列に無効な値が含まれています",
      "会話が作成されました。すぐに開始できます。URLを共有すれば、仲間を呼び込めます。 まずは話題の呼び水として、10個程度の書き込みをしてみてください。なるべく簡単なものを書き込むと、他の人が参加しやすくなります。 会話一覧への掲載は「基本情報」タブから行えます。",
      "Nostrリレーを1件以上設定してください",
      "経路を検索できない地点があります。地点を選び直してください。",
      "最新10件を表示中（全3件）",
      "%の人が賛成",
      "目的地まで徒歩で約10分・約123mです。",
      "10キロ離れています",
    ];

    expect(withoutReading(texts)).toEqual([]);
  });
});

describe("辞書の生成元", () => {
  function readJson(fileName: string): Record<string, unknown> {
    return JSON.parse(
      readFileSync(path.join(process.cwd(), fileName), "utf8"),
    ) as Record<string, unknown>;
  }

  it("ライセンスのオープンデータ名と設定例の支援文を取り込む", async () => {
    const texts = await collectTexts();
    const example = readJson("app-config.json.example") as {
      support: { heading: string; message: string };
    };

    expect(texts).toContain("位置参照情報（街区レベル）");
    expect(texts).toContain("公共データ利用規約（第1.0版）");
    expect(texts).toContain(example.support.heading);
    expect(texts).toContain(example.support.message);
  });

  it("運営からのお知らせの本文を取り込まない", async () => {
    const texts = await collectTexts();
    const example = readJson("app-config.json.example") as {
      announcement: { information: string };
    };

    expect(texts).not.toContain(example.announcement.information);

    if (existsSync(path.join(process.cwd(), "app-config.json"))) {
      const production = readJson("app-config.json") as {
        announcement: { information: string };
      };
      expect(texts).not.toContain(production.announcement.information);
    }
  });

  it("ライセンス名と設定例の語を辞書で読む", () => {
    for (const text of ["参照", "標高", "基盤", "労働災害", "仕事"]) {
      expect(
        annotateRuby(text).some((run) => run.reading !== undefined),
      ).toBe(true);
    }
  });
});
