/** @jest-environment node */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PRINT_FONT_LABELS } from "../font-set";
import { resolvePrintFontDirectory } from "../font-paths";

/**
 * 紙面のテストが読み込む書体の置き場所。書体はビルドの準備が取得するため、
 * 取得前の環境では組版のテストを飛ばす。
 */
export function printFontsDirectory(
  env: Record<string, string | undefined> = process.env,
  cwd: string = process.cwd(),
): string {
  return resolvePrintFontDirectory(
    { DATA_STATE_DIR: env.DATA_STATE_DIR },
    cwd,
  );
}

/**
 * 組版が読み込む3本がすべてそろっているか。`loadPrintFonts`は1本でも
 * 欠けると例外にするため、有無の判定も同じ3本で行う。
 */
export function printFontsAvailable(directory: string): boolean {
  try {
    for (const label of PRINT_FONT_LABELS) {
      readFileSync(join(directory, label.fileName));
    }
    return true;
  } catch {
    return false;
  }
}
