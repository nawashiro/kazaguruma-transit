import {
  uncoveredKanji,
  unreadableNames,
  warnUnreadableNames,
} from "../coverage";

describe("uncoveredKanji", () => {
  it("1文字の抜けも検出する", () => {
    expect(uncoveredKanji("於")).toEqual(["於"]);
    expect(uncoveredKanji("館")).toEqual(["館"]);
    expect(uncoveredKanji("再")).toEqual(["再"]);
  });

  it("数字の漢字と日付・時刻の単位は対象にしない", () => {
    expect(uncoveredKanji("一")).toEqual([]);
    expect(uncoveredKanji("10月25日")).toEqual([]);
    expect(uncoveredKanji("9時49分")).toEqual([]);
  });

  it("数字をともなわない漢字は検出する", () => {
    expect(uncoveredKanji("10件")).toEqual(["件"]);
  });
});

describe("unreadableNames", () => {
  it("辞書に無い2字以上の語を含む名前を返す", () => {
    expect(unreadableNames(["蜃気楼停留所"])).toEqual(["蜃気楼停留所"]);
  });

  it("1文字の抜けを含む名前も返す", () => {
    expect(unreadableNames(["於", "館", "再"])).toEqual(["於", "館", "再"]);
  });

  it("数詞だけが素で残る名前は返さない", () => {
    expect(unreadableNames(["西神田三丁目"])).toEqual([]);
  });

  it("日付と時刻の漢字は返さない", () => {
    expect(unreadableNames(["10月25日", "9時49分"])).toEqual([]);
  });

  it("辞書で読める名前は返さない", () => {
    expect(unreadableNames(["千代田区役所"])).toEqual([]);
  });
});

describe("warnUnreadableNames", () => {
  it("読めない名前だけを警告する", () => {
    const warn = jest.fn();

    expect(warnUnreadableNames(["千代田区役所", "蜃気楼停留所"], warn)).toEqual([
      "蜃気楼停留所",
    ]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("蜃気楼停留所");
  });

  it("すべて読めるときは警告しない", () => {
    const warn = jest.fn();

    expect(warnUnreadableNames(["千代田区役所"], warn)).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });
});
