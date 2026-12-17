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
  paragraph,
  paragraphHeight,
  toFonts,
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
): Promise<{ pdf: Buffer; next: number }> {
  const doc = new PDFDocument({ size: "A4", margin: 0 });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<void>((resolve) => doc.on("end", () => resolve()));
  const next = paragraph(doc, fonts!, text, {
    x: SHEET_MARGIN,
    y: SHEET_MARGIN,
    width: WIDTH,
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
