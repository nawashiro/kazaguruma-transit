/** @jest-environment node */

import PDFDocument from "pdfkit";

import { loadPrintFonts } from "../font-set";
import { GLYPH_PLACEHOLDER } from "../icons";
import {
  SHEET_BODY_SIZE,
  SHEET_MARGIN,
  SHEET_WIDTH,
} from "../route-sheet";
import {
  inlineRuns,
  inlineUnits,
  paragraph,
  paragraphHeight,
  textWidth,
  toFonts,
  warningHeight,
} from "../typography";
import { extractText, textBottomPt } from "../test-support/pdf-inspect";
import {
  printFontsAvailable,
  printFontsDirectory,
} from "../test-support/print-fonts";
import { SHEET_HEIGHT } from "../route-sheet";

const directory = printFontsDirectory();

const describeIfFonts = printFontsAvailable(directory) ? describe : describe.skip;

const fonts = printFontsAvailable(directory)
  ? toFonts(loadPrintFonts(directory))
  : undefined;
const WIDTH = SHEET_WIDTH - SHEET_MARGIN * 2;

/** 段落を組み、PDFの内容と組んだ後の高さを返す。 */
async function renderParagraph(
  text: string,
  glyphs: Array<{ kind: "stop" | "place" } | { step: number }>,
  maxLines?: number,
  width = WIDTH,
): Promise<{ pdf: Buffer; next: number }> {
  const doc = new PDFDocument({ size: "A4", margin: 0 });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<void>((resolve) => doc.on("end", () => resolve()));
  const next = paragraph(doc, fonts!, text, {
    x: SHEET_MARGIN,
    y: SHEET_MARGIN,
    width,
    fontSize: SHEET_BODY_SIZE,
    bold: true,
    glyphs,
    maxLines,
  });
  doc.end();
  await finished;
  return { pdf: Buffer.concat(chunks), next };
}

/** 並びを、印と文字のまとまりに直す。連続する文字は1つに連結する。 */
function sequenceOf(runs: ReturnType<typeof inlineRuns>): string[] {
  const sequence: string[] = [];
  for (const run of runs) {
    if (run.kind === "glyph") {
      if (!("step" in run.glyph)) {
        throw new Error("番号の印ではありません");
      }
      sequence.push(`印${run.glyph.step}`);
      continue;
    }
    const last = sequence.at(-1);
    if (last !== undefined && last.startsWith("文字:")) {
      sequence[sequence.length - 1] = `${last}${run.text}`;
    } else {
      sequence.push(`文字:${run.text}`);
    }
  }
  return sequence;
}

describe("inlineRuns", () => {
  it("印をプレースホルダの位置にだけ置く", () => {
    const runs = inlineRuns(
      `${GLYPH_PLACEHOLDER}降車バス停 から ${GLYPH_PLACEHOLDER}目的地`,
      [{ step: 3 }, { step: 4 }],
    );

    expect(sequenceOf(runs)).toEqual([
      "印3",
      "文字:降車バス停 から ",
      "印4",
      "文字:目的地",
    ]);
  });

  it("印の無い行では番号を取り出さない", () => {
    const runs = inlineRuns("目的地", [{ step: 4 }]);

    expect(runs.some((run) => run.kind === "glyph")).toBe(false);
    expect(
      runs.map((run) => (run.kind === "text" ? run.text : "")).join(""),
    ).toBe("目的地");
  });
});

describeIfFonts("番号の印を置く見出し", () => {
  it("印の数だけ番号を置き、地名を残す", async () => {
    const { pdf } = await renderParagraph(
      `${GLYPH_PLACEHOLDER}一番町1-2 から ${GLYPH_PLACEHOLDER}麹町出張所`,
      [{ step: 1 }, { step: 2 }],
    );
    const text = extractText(pdf)
      .filter((item) => item.fontSize >= SHEET_BODY_SIZE)
      .map((item) => item.text)
      .join("");

    expect(text).toContain("一番町1-2");
    expect(text).toContain("麹町出張所");
  });

  it("番号の印は、本文より小さい文字を増やさない", async () => {
    const { pdf } = await renderParagraph(
      `${GLYPH_PLACEHOLDER}あ1-2 から ${GLYPH_PLACEHOLDER}い3-4`,
      [{ step: 1 }, { step: 2 }],
    );
    const items = extractText(pdf);

    for (const item of items) {
      expect(item.fontSize).toBeGreaterThanOrEqual(SHEET_BODY_SIZE);
    }
  });

  it("番号の印は、種類の印と同じ行の高さに収める", () => {
    const text = `${GLYPH_PLACEHOLDER}一番町1-2 から`;

    const withSteps = paragraphHeight(fonts!, text, {
      width: WIDTH,
      fontSize: SHEET_BODY_SIZE,
      bold: true,
      glyphs: [{ step: 1 }],
    });
    const withKinds = paragraphHeight(fonts!, text, {
      width: WIDTH,
      fontSize: SHEET_BODY_SIZE,
      bold: true,
      glyphs: [{ kind: "place" }],
    });

    expect(withSteps).toBe(withKinds);
  });

  it("番号の印を置いても、本文の下端は組んだ高さに収まる", async () => {
    const text = `${GLYPH_PLACEHOLDER}千代田区営東松下町住宅 から ${GLYPH_PLACEHOLDER}麹町出張所`;
    const { pdf, next } = await renderParagraph(text, [{ step: 1 }, { step: 2 }]);
    const bottoms = extractText(pdf).map((item) =>
      textBottomPt(item, SHEET_HEIGHT),
    );

    expect(Math.max(...bottoms)).toBeLessThanOrEqual(next + 0.5);
  });

  it("行送りは本文サイズの1.7倍を保つ", async () => {
    const doc = new PDFDocument({ size: "A4", margin: 0 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    const finished = new Promise<void>((resolve) => doc.on("end", () => resolve()));

    paragraph(doc, fonts!, "千代田区営東松下町住宅から麹町出張所までの経路", {
      x: SHEET_MARGIN,
      y: SHEET_MARGIN,
      width: 120,
      fontSize: SHEET_BODY_SIZE,
      bold: true,
      glyphs: [],
    });
    doc.end();
    await finished;

    const baselines = [
      ...new Set(
        extractText(Buffer.concat(chunks))
          .filter((item) => item.fontSize === SHEET_BODY_SIZE)
          .map((item) => item.y),
      ),
    ].sort((first, second) => first - second);

    expect(baselines.length).toBeGreaterThan(1);
    for (let index = 1; index < baselines.length; index += 1) {
      expect(baselines[index] - baselines[index - 1]).toBeCloseTo(
        SHEET_BODY_SIZE * 1.7,
        1,
      );
    }
  });
});

describeIfFonts("ルビの横の幅", () => {
  it("ルビを持つ区間の幅を、親文字と読みの長いほうにする", () => {
    const units = inlineUnits(fonts!, "乗車 麹町出張所", {
      fontSize: SHEET_BODY_SIZE,
      bold: true,
      glyphs: [],
    });
    const jousha = units.find(
      (unit) => unit.kind === "text" && unit.text === "乗車",
    );
    const kojimachi = units.find(
      (unit) => unit.kind === "text" && unit.text === "麹町出張所",
    );

    if (jousha?.kind !== "text") throw new Error("乗車の単位がありません");
    expect(jousha.ruby).toBe("じょうしゃ");
    expect(jousha.width).toBeCloseTo(
      Math.max(
        textWidth(fonts!.bold, SHEET_BODY_SIZE, "乗車"),
        textWidth(fonts!.bold, SHEET_BODY_SIZE / 2, "じょうしゃ"),
      ),
      5,
    );

    if (kojimachi?.kind !== "text") {
      throw new Error("麹町出張所の単位がありません");
    }
    expect(kojimachi.width).toBeGreaterThan(
      textWidth(fonts!.bold, SHEET_BODY_SIZE, "麹町出張所"),
    );
  });

  it("隣り合うルビを重ねずに組む", async () => {
    const { pdf } = await renderParagraph("乗車 麹町出張所", []);
    const rubies = extractText(pdf).filter(
      (item) => item.fontSize < SHEET_BODY_SIZE && item.text.trim().length > 0,
    );

    expect(rubies.map((item) => item.text)).toEqual([
      "じょうしゃ",
      "こうじまちしゅっちょうしょ",
    ]);
    const [first, second] = rubies;
    expect(
      first.x + textWidth(fonts!.bold, first.fontSize, first.text),
    ).toBeLessThanOrEqual(second.x + 0.01);
    expect(first.x).toBeGreaterThanOrEqual(SHEET_MARGIN - 0.01);
  });

  it("ルビの幅で段落を折り返す", () => {
    const narrow = paragraphHeight(fonts!, "ああ乗車", {
      width: 60,
      fontSize: SHEET_BODY_SIZE,
    });
    const wide = paragraphHeight(fonts!, "ああ乗車", {
      width: 70,
      fontSize: SHEET_BODY_SIZE,
    });

    expect(narrow - wide).toBeCloseTo(SHEET_BODY_SIZE * 1.7, 5);
  });

  it("行末のルビを組んだ幅の内側に収める", async () => {
    const width = SHEET_BODY_SIZE * 13;
    const { pdf } = await renderParagraph(
      `${"あ".repeat(9)}東松下町`,
      [],
      undefined,
      width,
    );
    const over = extractText(pdf).filter(
      (item) =>
        item.x + textWidth(fonts!.bold, item.fontSize, item.text) >
        SHEET_MARGIN + width + 0.5,
    );

    expect(over.map((item) => item.text)).toEqual([]);
  });

  it("警告の枠の幅にルビの全幅を含める", () => {
    const inline = warningHeight(
      fonts!,
      { badge: "東松下町", description: "ああ" },
      { x: SHEET_MARGIN, width: 120, fontSize: SHEET_BODY_SIZE },
    );
    const stacked = warningHeight(
      fonts!,
      { badge: "東松下町", description: "ああ" },
      { x: SHEET_MARGIN, width: 100, fontSize: SHEET_BODY_SIZE },
    );

    expect(stacked - inline).toBeCloseTo(SHEET_BODY_SIZE * 1.7, 5);
  });
});

describeIfFonts("段落の最大行数", () => {
  it("指定した行数で切り、最後の行に省略記号を付ける", async () => {
    const text = "あ".repeat(100);
    const fullHeight = paragraphHeight(fonts!, text, {
      width: WIDTH,
      fontSize: SHEET_BODY_SIZE,
    });
    const clippedHeight = paragraphHeight(fonts!, text, {
      width: WIDTH,
      fontSize: SHEET_BODY_SIZE,
      maxLines: 2,
    });
    const { pdf } = await renderParagraph(text, [], 2);
    const lines = extractText(pdf)
      .filter((item) => item.fontSize === SHEET_BODY_SIZE)
      .map((item) => item.text);

    expect(clippedHeight).toBeCloseTo(SHEET_BODY_SIZE * 1.7 * 2, 5);
    expect(clippedHeight).toBeLessThan(fullHeight);
    expect(lines).toHaveLength(2);
    expect(lines.at(-1)?.endsWith("…")).toBe(true);
  });

  it("全文が収まるときは省略記号を付けない", async () => {
    const text = "短いメモの本文です。";
    const { pdf } = await renderParagraph(text, [], 5);
    const shown = extractText(pdf)
      .filter((item) => item.fontSize === SHEET_BODY_SIZE)
      .map((item) => item.text)
      .join("");

    expect(shown).toBe(text);
    expect(shown).not.toContain("…");
  });

  it("最大行数を渡さないときは全行を組む", () => {
    const text = "あ".repeat(100);
    const withoutMaxLines = paragraphHeight(fonts!, text, {
      width: WIDTH,
      fontSize: SHEET_BODY_SIZE,
    });
    const withMaxLines = paragraphHeight(fonts!, text, {
      width: WIDTH,
      fontSize: SHEET_BODY_SIZE,
      maxLines: 2,
    });

    expect(withoutMaxLines).toBeGreaterThan(withMaxLines);
  });
});

describeIfFonts("字形の欠け", () => {
  it("字形を持たない文字はコードポイントを含むエラーにする", () => {
    expect(() =>
      paragraphHeight(fonts!, "🔍", {
        width: WIDTH,
        fontSize: SHEET_BODY_SIZE,
      }),
    ).toThrow(/U\+1F50D/i);
  });
});
