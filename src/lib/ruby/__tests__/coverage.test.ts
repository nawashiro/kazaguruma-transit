import { unreadableNames, warnUnreadableNames } from "../coverage";

describe("unreadableNames", () => {
  it("辞書に無い2字以上の語を含む名前を返す", () => {
    expect(unreadableNames(["蜃気楼停留所"])).toEqual(["蜃気楼停留所"]);
  });

  it("1文字の語だけが素で残る名前は返さない", () => {
    expect(unreadableNames(["九段上", "飯田橋駅前"])).toEqual([]);
  });

  it("数詞だけが素で残る名前は返さない", () => {
    expect(unreadableNames(["西神田三丁目"])).toEqual([]);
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
