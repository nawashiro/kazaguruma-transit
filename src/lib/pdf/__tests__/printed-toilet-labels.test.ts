/** @jest-environment node */

import { MARKER_DIAMETER } from "../icons";
import { loadPrintFonts } from "../font-set";
import {
  PRINTED_TOILET_NAME_GAP,
  PRINTED_TOILET_NAME_HALO_WIDTH,
  PRINTED_TOILET_NAME_LINE_HEIGHT,
  PRINTED_TOILET_NAME_MAX_WIDTH,
  PRINTED_TOILET_NAME_SIZE,
  layoutPrintedToiletName,
  printedToiletNameExtent,
  printedToiletNameSvg,
  printedToiletLabelExtents,
} from "../printed-toilet-labels";
import {
  printFontsAvailable,
  printFontsDirectory,
} from "../test-support/print-fonts";

const directory = printFontsDirectory();

const describeIfFonts = printFontsAvailable(directory) ? describe : describe.skip;

describe("印刷地図のトイレ名の寸法", () => {
  it("本文より小さい22pxで、1行を240pxに収める", () => {
    expect(PRINTED_TOILET_NAME_SIZE).toBe(22);
    expect(PRINTED_TOILET_NAME_LINE_HEIGHT).toBeCloseTo(22 * 1.3);
    expect(PRINTED_TOILET_NAME_GAP).toBe(6);
    expect(PRINTED_TOILET_NAME_MAX_WIDTH).toBe(240);
    expect(PRINTED_TOILET_NAME_HALO_WIDTH).toBe(4);
  });
});

describeIfFonts("layoutPrintedToiletName", () => {
  const fonts = printFontsAvailable(directory)
    ? loadPrintFonts(directory)
    : undefined;

  it("1行に収まる名前はそのまま1行にする", () => {
    const layout = layoutPrintedToiletName(fonts!.bold, "公衆トイレ");

    expect(layout?.lines).toEqual(["公衆トイレ"]);
    expect(layout?.width).toBeLessThanOrEqual(PRINTED_TOILET_NAME_MAX_WIDTH);
    expect(layout?.height).toBeCloseTo(PRINTED_TOILET_NAME_LINE_HEIGHT);
  });

  it("1行に収まらない名前を2行へ折り返す", () => {
    const name = "あ".repeat(20);
    const layout = layoutPrintedToiletName(fonts!.bold, name);

    expect(layout?.lines).toHaveLength(2);
    expect(layout?.lines.join("")).toBe(name);
  });

  it("2行を越える名前は行を増やし、文字を省かない", () => {
    const name = "あ".repeat(30);
    const layout = layoutPrintedToiletName(fonts!.bold, name);

    expect(layout?.lines.length).toBeGreaterThan(2);
    expect(layout?.lines.join("")).toBe(name);
    expect(layout?.lines.join("")).not.toContain("…");
    expect(layout?.width).toBeLessThanOrEqual(PRINTED_TOILET_NAME_MAX_WIDTH);
  });

  it("空の名前はラベルにしない", () => {
    expect(layoutPrintedToiletName(fonts!.bold, "")).toBeNull();
  });

  it("書体が字形を持たない文字で例外にする", () => {
    const stub = {
      ...fonts!.bold,
      hasGlyphForCodePoint: () => false,
    };

    expect(() => layoutPrintedToiletName(stub, "公衆トイレ")).toThrow(
      /組版に使う書体が字形を持ちません/,
    );
  });
});

describeIfFonts("printedToiletNameExtent", () => {
  const fonts = printFontsAvailable(directory)
    ? loadPrintFonts(directory)
    : undefined;

  it("記号と名前の両方を外接矩形に含める", () => {
    const layout = layoutPrintedToiletName(fonts!.bold, "公衆トイレ")!;
    const extent = printedToiletNameExtent(layout);

    expect(extent.left).toBeLessThanOrEqual(layout.width / 2);
    expect(extent.right).toBeGreaterThanOrEqual(layout.width / 2);
    expect(extent.top).toBeLessThanOrEqual(-MARKER_DIAMETER / 2);
    expect(extent.bottom).toBeGreaterThanOrEqual(
      MARKER_DIAMETER / 2 + PRINTED_TOILET_NAME_GAP + layout.height,
    );
  });
});

describeIfFonts("printedToiletLabelExtents", () => {
  const fonts = printFontsAvailable(directory)
    ? loadPrintFonts(directory)
    : undefined;

  it("名前のあるトイレだけ外接矩形を作り、名前の無いトイレは作らない", () => {
    const extents = printedToiletLabelExtents(
      [
        { position: [139.75, 35.69], name: "公衆トイレ" },
        { position: [139.751, 35.691], name: null },
      ],
      fonts!.bold,
    );

    expect(extents).toHaveLength(1);
    expect(extents[0]?.point).toEqual([139.75, 35.69]);
  });
});

describeIfFonts("printedToiletNameSvg", () => {
  const fonts = printFontsAvailable(directory)
    ? loadPrintFonts(directory)
    : undefined;

  it("記号の直下中央に、白い縁取りと黒い文字を描く", () => {
    const svg = printedToiletNameSvg(fonts!.bold, "公衆トイレ", [100, 200]);

    expect(svg).toContain('stroke="#ffffff"');
    expect(svg).toContain('fill="#111111"');
    expect(svg).toContain("translate(100 ");
    const baseline = Number(
      /translate\(100 ([0-9.]+)\)/.exec(svg)?.[1] ?? Number.NaN,
    );
    expect(baseline).toBeGreaterThan(200 + MARKER_DIAMETER / 2);
  });

  it("折り返した行の数だけ白と黒の組を描く", () => {
    const name = "あ".repeat(20);
    const layout = layoutPrintedToiletName(fonts!.bold, name)!;
    const svg = printedToiletNameSvg(fonts!.bold, name, [100, 200]);

    expect(svg.match(/<path/g)).toHaveLength(layout.lines.length * 2);
    expect(svg.match(/stroke="#ffffff"/g)).toHaveLength(layout.lines.length);
    expect(svg.match(/fill="#111111"/g)).toHaveLength(layout.lines.length);
  });

  it("名前が変われば字形も変わる", () => {
    const first = printedToiletNameSvg(fonts!.bold, "公衆トイレA", [100, 200]);
    const second = printedToiletNameSvg(fonts!.bold, "公衆トイレB", [100, 200]);

    expect(first).not.toBe(second);
  });
});
