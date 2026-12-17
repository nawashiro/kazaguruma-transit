/** @jest-environment node */

import { drawTextOnBaseline } from "../baseline";
import { loadPrintFonts } from "../font-set";
import { extractText } from "../test-support/pdf-inspect";
import {
  printFontsAvailable,
  printFontsDirectory,
} from "../test-support/print-fonts";

import PDFDocument from "pdfkit";

const directory = printFontsDirectory();

const describeIfFonts = printFontsAvailable(directory) ? describe : describe.skip;

/** 文書を作り、バイト列を返す。 */
async function renderDocument(text: string, bold = false): Promise<Buffer> {
  const fonts = loadPrintFonts(directory);
  const doc = new PDFDocument({ size: "A4", margin: 0 });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<void>((resolve) => doc.on("end", () => resolve()));

  drawTextOnBaseline(
    doc as unknown as Parameters<typeof drawTextOnBaseline>[0],
    text,
    { x: 100, baselineY: 300, fontSize: 12 },
    bold ? fonts.bold : fonts.regular,
  );

  doc.end();
  await finished;
  return Buffer.concat(chunks);
}

describeIfFonts("書体を1本にした行", () => {
  it("Noto Sans CJK JPだけを埋め込む", async () => {
    const raw = (await renderDocument("東京喱숙소大王")).toString("latin1");

    expect(raw).toContain("NotoSansCJKjp-Regular");
    expect(raw).not.toContain("BIZUDGothic");
  });

  it("太字もNoto Sans CJK JPだけを埋め込む", async () => {
    const raw = (await renderDocument("東京", true)).toString("latin1");

    expect(raw).toContain("NotoSansCJKjp-Bold");
    expect(raw).not.toContain("BIZUDGothic");
  });

  it("文字を欠かさず紙面に置く", async () => {
    const text = "東京喱숙소大王";
    const pdf = await renderDocument(text);
    const items = extractText(pdf);
    const glyphs = items.reduce((total, item) => total + item.text.length, 0);

    expect(glyphs).toBe([...text].length);
  });

  it("1本の書体で描くので、文字のベースラインが揃う", async () => {
    const pdf = await renderDocument("東京喱숙소大王");
    const items = extractText(pdf);
    const baselines = new Set(items.map((item) => item.y.toFixed(2)));

    expect(baselines.size).toBe(1);
  });

  it("字形を持たない文字は描かずにエラーにする", () => {
    const fonts = loadPrintFonts(directory);
    const doc = new PDFDocument({ size: "A4", margin: 0 });

    expect(() =>
      drawTextOnBaseline(
        doc as unknown as Parameters<typeof drawTextOnBaseline>[0],
        "🔍",
        { x: 100, baselineY: 300, fontSize: 12 },
        fonts.regular,
      ),
    ).toThrow(/U\+1F50D/i);
    doc.end();
  });
});
