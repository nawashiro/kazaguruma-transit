import { Slugger, slugify } from "@/lib/guide/slug";

describe("slugify", () => {
  it("日本語の見出しをそのままアンカーにする", () => {
    expect(slugify("基本的な使いかた")).toBe("基本的な使いかた");
  });

  it("ルビの読みを混ぜず、素の文字を使う前提の値を返す", () => {
    expect(slugify("風ぐるまってなに")).toBe("風ぐるまってなに");
    expect(slugify("風ぐるまってなに")).not.toContain("かざ");
  });

  it("末尾の疑問符を落とす", () => {
    expect(slugify("風ぐるまってなに？")).toBe("風ぐるまってなに");
  });

  it("区切りの記号を落とし、空白の連なりを1つのハイフンにする", () => {
    expect(slugify("ふりがなをつける / 消す")).toBe("ふりがなをつける-消す");
  });

  it("中黒を落とす", () => {
    expect(slugify("出発地・目的地の選び方")).toBe("出発地目的地の選び方");
  });

  it("英字を小文字にする", () => {
    expect(slugify("Install App")).toBe("install-app");
  });

  it("前後のハイフンを残さない", () => {
    expect(slugify(" 前後の空白 ")).toBe("前後の空白");
    expect(slugify("？？")).toBe("");
  });
});

describe("Slugger", () => {
  it("同じアンカーに連番を付ける", () => {
    const slugger = new Slugger();
    expect(slugger.take("節")).toBe("節");
    expect(slugger.take("節")).toBe("節-2");
    expect(slugger.take("節")).toBe("節-3");
  });

  it("別のアンカーには連番を付けない", () => {
    const slugger = new Slugger();
    expect(slugger.take("一つ目")).toBe("一つ目");
    expect(slugger.take("二つ目")).toBe("二つ目");
    expect(slugger.take("一つ目")).toBe("一つ目-2");
  });
});
