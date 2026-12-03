/** @jest-environment node */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { drawRunsOnBaseline } from "../baseline";
import { loadPrintFonts } from "../font-set";
import { resolvePrintFontDirectory } from "../font-paths";
import { splitRuns } from "../text-runs";
import { extractText } from "../test-support/pdf-inspect";

import PDFDocument from "pdfkit";

const directory = resolvePrintFontDirectory(
  { DATA_STATE_DIR: process.env.DATA_STATE_DIR },
  process.cwd(),
);

function available(): boolean {
  try {
    readFileSync(join(directory, "BIZUDGothic-Regular.ttf"));
    readFileSync(join(directory, "NotoSansCJKjp-Regular.otf"));
    return true;
  } catch {
    return false;
  }
}

const describeIfFonts = available() ? describe : describe.skip;

/** 文書を作り、バイト列を返す。 */
async function renderDocument(): Promise<Buffer> {
  const fonts = loadPrintFonts(directory);
  const doc = new PDFDocument({ size: "A4", margin: 0 });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<void>((resolve) => doc.on("end", () => resolve()));

  const text = "東京喱숙소大王";
  const runs = splitRuns(
    text,
    (character) =>
      fonts.primaryRegular.hasGlyphForCodePoint(character.codePointAt(0) ?? 0),
    (character) =>
      fonts.fallback.hasGlyphForCodePoint(character.codePointAt(0) ?? 0),
  );
  drawRunsOnBaseline(
    doc as unknown as Parameters<typeof drawRunsOnBaseline>[0],
    runs,
    { x: 100, baselineY: 300, fontSize: 12 },
    { primary: fonts.primaryRegular, fallback: fonts.fallback },
  );

  doc.end();
  await finished;
  return Buffer.concat(chunks);
}

describeIfFonts("書体を切り替えた行", () => {
  it("主書体と副書体の両方を使う", async () => {
    const pdf = await renderDocument();
    const raw = pdf.toString("latin1");

    expect(raw).toContain("BIZUDGothic-Regular");
    expect(raw).toContain("NotoSansCJKjp-Regular");
  });

  it("書体を切り替えても、文字のベースラインが揃う", async () => {
    const pdf = await renderDocument();
    const items = extractText(pdf);

    expect(items.length).toBeGreaterThan(1);
    const baselines = new Set(items.map((item) => item.y.toFixed(2)));
    expect(baselines.size).toBe(1);
  });

  it("文字を欠かさず紙面に置く", async () => {
    const pdf = await renderDocument();
    const items = extractText(pdf);
    const glyphs = items.reduce((total, item) => total + item.text.length, 0);

    expect(glyphs).toBe([..."東京喱숙소大王"].length);
  });

  it("文字を置く命令が1つにまとまらない。書体の切り替えを保つ", async () => {
    const pdf = await renderDocument();
    const items = extractText(pdf);
    const fonts = new Set(items.map((item) => item.fontName));

    expect(fonts.size).toBeGreaterThan(1);
  });
});
