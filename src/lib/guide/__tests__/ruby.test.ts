import { GuideContentError } from "@/lib/guide/errors";
import { expandRuby, plainText } from "@/lib/guide/ruby";

const SOURCE = "content/guides/usage.md";

describe("expandRuby", () => {
  it("ルビの区間だけを振り、送り仮名は素の文字にする", () => {
    expect(expandRuby("{風|かざ}ぐるま", SOURCE)).toEqual([
      { type: "ruby", text: "風", reading: "かざ" },
      { type: "text", text: "ぐるま" },
    ]);
  });

  it("ルビを含まない文は1つの文字区間にする", () => {
    expect(expandRuby("あいうえお", SOURCE)).toEqual([
      { type: "text", text: "あいうえお" },
    ]);
  });

  it("複数のルビを順に扱う", () => {
    expect(expandRuby("{風|かざ}と{雨|あめ}", SOURCE)).toEqual([
      { type: "ruby", text: "風", reading: "かざ" },
      { type: "text", text: "と" },
      { type: "ruby", text: "雨", reading: "あめ" },
    ]);
  });

  it("エスケープした波括弧を文字として残す", () => {
    expect(expandRuby("波括弧は\\{と\\}で書く", SOURCE)).toEqual([
      { type: "text", text: "波括弧は{と}で書く" },
    ]);
  });

  it("ルビの本文に漢字が混じる語を扱う", () => {
    expect(expandRuby("{乗換案内|のりかえあんない}", SOURCE)).toEqual([
      { type: "ruby", text: "乗換案内", reading: "のりかえあんない" },
    ]);
  });

  it("閉じ波括弧が無ければエラーにする", () => {
    expect(() => expandRuby("{風|かざ", SOURCE)).toThrow(GuideContentError);
    expect(() => expandRuby("{風|かざ", SOURCE)).toThrow(/閉じ波括弧/u);
  });

  it("区切りの縦棒が無ければエラーにする", () => {
    expect(() => expandRuby("{風かざ}", SOURCE)).toThrow(/区切り/u);
  });

  it("読みが空ならエラーにする", () => {
    expect(() => expandRuby("{風|}", SOURCE)).toThrow(/読みが空/u);
  });

  it("本文が空ならエラーにする", () => {
    expect(() => expandRuby("{|かざ}", SOURCE)).toThrow(/本文が空/u);
  });

  it("漢字を含まない区間にルビを振ろうとしたらエラーにする", () => {
    expect(() => expandRuby("{かぜ|かざ}", SOURCE)).toThrow(/漢字がない/u);
  });

  it("エラーにファイル名を含める", () => {
    expect(() => expandRuby("{風|}", SOURCE)).toThrow(new RegExp(SOURCE, "u"));
  });
});

describe("plainText", () => {
  it("ルビを展開した素の文字を返す", () => {
    expect(plainText("{風|かざ}ぐるまってなに？", SOURCE)).toBe(
      "風ぐるまってなに？",
    );
  });
});
