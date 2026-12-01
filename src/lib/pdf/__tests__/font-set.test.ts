/** @jest-environment node */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { loadPrintFonts, PRINT_FONT_LABELS } from "../font-set";
import { resolvePrintFontDirectory } from "../font-paths";

const directory = resolvePrintFontDirectory(
  { DATA_STATE_DIR: process.env.DATA_STATE_DIR },
  process.cwd(),
);

function available(): boolean {
  try {
    for (const label of PRINT_FONT_LABELS) {
      readFileSync(join(directory, label.fileName));
    }
    return true;
  } catch {
    return false;
  }
}

const describeIfFonts = available() ? describe : describe.skip;

describeIfFonts("loadPrintFonts", () => {
  it("3本を読み、主書体と副書体を分けて返す", () => {
    const fonts = loadPrintFonts(directory);

    expect(fonts.primaryRegular.postscriptName).toBe("BIZUDGothic-Regular");
    expect(fonts.primaryBold.postscriptName).toBe("BIZUDGothic-Bold");
    expect(fonts.fallback.postscriptName).toBe("NotoSansCJKjp-Regular");
  });

  it("数字の幅が揃う主書体を選んでいる", () => {
    const { primaryRegular } = loadPrintFonts(directory);
    const widths = [..."0123456789"].map(
      (digit) =>
        primaryRegular.layout(digit).advanceWidth / primaryRegular.unitsPerEm,
    );

    expect(new Set(widths.map((width) => width.toFixed(3))).size).toBe(1);
  });

  it("主書体が持たない文字を副書体が補う", () => {
    const { primaryRegular, fallback } = loadPrintFonts(directory);
    for (const character of "ệ喱內숙소") {
      const codePoint = character.codePointAt(0) ?? 0;
      expect(primaryRegular.hasGlyphForCodePoint(codePoint)).toBe(false);
      expect(fallback.hasGlyphForCodePoint(codePoint)).toBe(true);
    }
  });

  it("主書体がフォールバックの文字を含めて既知の字形を持つ", () => {
    const { primaryRegular } = loadPrintFonts(directory);
    for (const character of "麹町出張所、。「」徒歩階段乗換") {
      expect(
        primaryRegular.hasGlyphForCodePoint(character.codePointAt(0) ?? 0),
      ).toBe(true);
    }
  });

  it("字体の置き場所にファイルがなければ例外を投げる", () => {
    expect(() => loadPrintFonts(join(directory, "missing"))).toThrow(/フォント/);
  });
});
