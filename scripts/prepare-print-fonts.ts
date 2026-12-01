import { join } from "node:path";

import {
  PRINT_FONT_FILES,
  ensurePrintFonts,
  printFontCacheDirectory,
} from "../src/lib/pdf/fonts";
import { resolveStatePaths } from "./lib/artifact-state";

/**
 * 印刷用PDFの和文フォントを状態の置き場所へ用意する。組版はフォントが
 * 無いと始められないため、ビルドの前に一度だけ走らせる。
 */
async function run(): Promise<void> {
  const paths = resolveStatePaths({ cwd: process.cwd(), env: process.env });
  const result = await ensurePrintFonts({
    cacheDirectory: printFontCacheDirectory(paths.root),
    fetch: (uri) => fetch(uri, {
      headers: {
        "user-agent": "kazaguruma-transit (+https://github.com/nawashiro/kazaguruma-transit)",
      },
    }),
    report: (message) => process.stderr.write(`${message}\n`),
  });

  if (result.status === "error") {
    process.stderr.write(`${result.error.message}\n`);
    process.exitCode = 1;
    return;
  }

  process.stderr.write(
    `フォントを用意しました: ${result.downloaded}本を取得、置き場所 ${join(
      printFontCacheDirectory(paths.root),
    )}\n`,
  );
  for (const source of PRINT_FONT_FILES) {
    process.stderr.write(`  ${source.fileName}\n`);
  }
}

void run();
