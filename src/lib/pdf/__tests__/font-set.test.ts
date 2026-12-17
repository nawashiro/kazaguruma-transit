/** @jest-environment node */

import { join } from "node:path";

import { loadPrintFonts } from "../font-set";
import {
  printFontsAvailable,
  printFontsDirectory,
} from "../test-support/print-fonts";

const directory = printFontsDirectory();

const describeIfFonts = printFontsAvailable(directory) ? describe : describe.skip;

describeIfFonts("loadPrintFonts", () => {
  it("2本を読み、本文と太字を分けて返す", () => {
    const fonts = loadPrintFonts(directory);

    expect(fonts.regular.postscriptName).toBe("NotoSansCJKjp-Regular");
    expect(fonts.bold.postscriptName).toBe("NotoSansCJKjp-Bold");
  });

  it("数字の幅が揃う本文の書体を選んでいる", () => {
    const { regular } = loadPrintFonts(directory);
    const widths = [..."0123456789"].map(
      (digit) => regular.layout(digit).advanceWidth / regular.unitsPerEm,
    );

    expect(new Set(widths.map((width) => width.toFixed(3))).size).toBe(1);
  });

  it("地名と記号の字形を持つ", () => {
    const { regular } = loadPrintFonts(directory);
    for (const character of "ệ喱內숙소麹町出張所、。「」徒歩階段乗換") {
      expect(
        regular.hasGlyphForCodePoint(character.codePointAt(0) ?? 0),
      ).toBe(true);
    }
  });

  it("字体の置き場所にファイルがなければ例外を投げる", () => {
    expect(() => loadPrintFonts(join(directory, "missing"))).toThrow(/フォント/);
  });
});
