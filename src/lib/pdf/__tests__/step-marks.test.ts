/** @jest-environment node */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { loadPrintFonts } from "../font-set";
import { resolvePrintFontDirectory } from "../font-paths";
import { STEP_BOX, STEP_DIGIT_HEIGHT, stepMarkPath } from "../step-marks";

const directory = resolvePrintFontDirectory(
  { DATA_STATE_DIR: process.env.DATA_STATE_DIR },
  process.cwd(),
);

function fontsAvailable(): boolean {
  try {
    readFileSync(join(directory, "BIZUDGothic-Bold.ttf"));
    return true;
  } catch {
    return false;
  }
}

const describeIfFonts = fontsAvailable() ? describe : describe.skip;

/** パス文字列の座標を読む。`M`・`L`・`Q`・`C`の数字をすべて拾う。 */
function coordinates(data: string): Array<[number, number]> {
  const points: Array<[number, number]> = [];
  for (const match of data.matchAll(/[MLQC](-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)) {
    points.push([Number(match[1]), Number(match[2])]);
  }
  return points;
}

/** 曲線の制御点も含めた、輪郭の外接矩形。 */
function boundsOf(data: string): { minX: number; minY: number; maxX: number; maxY: number } {
  const points = coordinates(data);
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  };
}

describeIfFonts("stepMarkPath", () => {
  const fonts = loadPrintFonts(directory);

  it("1と4の輪郭を24×24の箱の内側に置く", () => {
    for (const step of [1, 4]) {
      const bounds = boundsOf(stepMarkPath(fonts.primaryBold, step));

      expect(bounds.minX).toBeGreaterThanOrEqual(-0.01);
      expect(bounds.minY).toBeGreaterThanOrEqual(-0.01);
      expect(bounds.maxX).toBeLessThanOrEqual(STEP_BOX + 0.01);
      expect(bounds.maxY).toBeLessThanOrEqual(STEP_BOX + 0.01);
    }
  });

  it("数字の高さを箱の5/8にそろえる", () => {
    for (const step of [1, 2, 4, 10]) {
      const bounds = boundsOf(stepMarkPath(fonts.primaryBold, step));

      expect(bounds.maxY - bounds.minY).toBeCloseTo(STEP_DIGIT_HEIGHT, 1);
    }
  });

  it("数字ごとに別の輪郭を返す", () => {
    const paths = [1, 2, 3, 4].map((step) =>
      stepMarkPath(fonts.primaryBold, step),
    );

    expect(new Set(paths).size).toBe(paths.length);
  });

  it("同じ書体と数字で2回呼ぶと同じ輪郭を返す", () => {
    const first = stepMarkPath(fonts.primaryBold, 2);
    const second = stepMarkPath(fonts.primaryBold, 2);

    expect(second).toBe(first);
  });

  it("Truetypeの輪郭に無い命令を残さない", () => {
    const data = stepMarkPath(fonts.primaryBold, 3);

    expect(data).not.toMatch(/[AaSsTtHhVv]/);
    expect(data.endsWith("Z")).toBe(true);
  });
});

describeIfFonts("stepMarkPathの受け付ける番号", () => {
  const fonts = loadPrintFonts(directory);

  it("1以上の整数を受け付ける", () => {
    expect(stepMarkPath(fonts.primaryBold, 1)).toContain("M");
    expect(stepMarkPath(fonts.primaryBold, 12)).toContain("M");
  });

  it("0と負の数と小数を例外にする", () => {
    expect(() => stepMarkPath(fonts.primaryBold, 0)).toThrow(/1以上の整数/);
    expect(() => stepMarkPath(fonts.primaryBold, -1)).toThrow(/1以上の整数/);
    expect(() => stepMarkPath(fonts.primaryBold, 1.5)).toThrow(/1以上の整数/);
  });
});

describeIfFonts("書体と輪郭の対応", () => {
  it("書体が変われば同じ番号でも輪郭が変わる", () => {
    const fonts = loadPrintFonts(directory);
    const bold = stepMarkPath(fonts.primaryBold, 1);
    const regular = stepMarkPath(fonts.primaryRegular, 1);

    expect(regular).not.toBe(bold);
  });

  it("書体が持たない字形の番号で例外にする", () => {
    const fonts = loadPrintFonts(directory);
    const stub = {
      ...fonts.primaryBold,
      layout: () => ({ advanceWidth: 0, glyphs: [] }),
      hasGlyphForCodePoint: () => false,
    };

    expect(() => stepMarkPath(stub, 1)).toThrow(/字形の無い番号/);
  });
});
