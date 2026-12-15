/** @jest-environment node */

jest.unmock("fs");

import { readFileSync } from "node:fs";
import path from "node:path";

import { annotateRuby } from "../../src/lib/ruby/annotate";
import { alignReading, readingsOfText } from "../lib/ruby-readings";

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

describe("地点データの地域名", () => {
  it("すべての地域名の漢字に読みが付く", () => {
    const artifact = JSON.parse(
      readFileSync(
        path.join(process.cwd(), "public/generated/location-data.json"),
        "utf8",
      ),
    ) as { derivedRegions: Record<string, string> };
    const kanji = /[\u4e00-\u9fff\u3400-\u4dbf々]/u;
    const uncovered = [...new Set(Object.values(artifact.derivedRegions))]
      .map((name) => ({
        name,
        bare: annotateRuby(name)
          .filter((run) => run.reading === undefined && kanji.test(run.text))
          .map((run) => run.text),
      }))
      .filter((entry) => entry.bare.length > 0);

    expect(uncovered).toEqual([]);
  });
});
