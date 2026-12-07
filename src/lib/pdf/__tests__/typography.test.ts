/** @jest-environment node */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import PDFDocument from "pdfkit";

import { loadPrintFonts } from "../font-set";
import { resolvePrintFontDirectory } from "../font-paths";
import { GLYPH_PLACEHOLDER } from "../icons";
import {
  SHEET_BODY_SIZE,
  SHEET_MARGIN,
  SHEET_WIDTH,
} from "../route-sheet";
import { paragraph, paragraphHeight, toFonts } from "../typography";
import { extractText, textBottomPt } from "../test-support/pdf-inspect";
import { SHEET_HEIGHT } from "../route-sheet";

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

const fonts = fontsAvailable() ? toFonts(loadPrintFonts(directory)) : undefined;
const WIDTH = SHEET_WIDTH - SHEET_MARGIN * 2;

/** 段落を組み、PDFの内容と組んだ後の高さを返す。 */
async function renderParagraph(
  text: string,
  glyphs: Array<{ kind: "stop" | "place" } | { step: number }>,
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
  });
  doc.end();
  await finished;
  return { pdf: Buffer.concat(chunks), next };
}

describeIfFonts("番号の印を置く見出し", () => {
  it("印の数だけ番号を置き、地名を残す", async () => {
    const { pdf } = await renderParagraph(
      `${GLYPH_PLACEHOLDER}一番町1-2 から ${GLYPH_PLACEHOLDER}麹町出張所`,
      [{ step: 1 }, { step: 2 }],
    );
    const text = extractText(pdf)
      .map((item) => item.text)
      .join("");

    expect(text).toContain("一番町1-2");
    expect(text).toContain("麹町出張所");
  });

  it("番号の印は、本文より小さい文字を増やさない", async () => {
    const { pdf } = await renderParagraph(
      `${GLYPH_PLACEHOLDER}一番町1-2 から ${GLYPH_PLACEHOLDER}麹町出張所`,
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
});
