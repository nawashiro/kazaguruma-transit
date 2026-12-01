import path from "node:path";

import { resolvePrintFontDirectory } from "./font-paths";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 紙面の生成に使う取得物の置き場所。フォントと同じ根に置き、状態の置き場所
 * （`DATA_STATE_DIR`）の決め方に揃える。
 */
export function resolvePrintTileDirectory(
  env: Record<string, string | undefined> = process.env,
  cwd: string = process.cwd(),
): string {
  return path.join(path.dirname(resolvePrintFontDirectory(env, cwd)), "tiles");
}

/** 地図の描画の上限時間。実測では地図1枚あたり0.4〜0.9秒で終わる。 */
export const PRINT_MAP_TIMEOUT_MS = 25_000;

export { DAY_MS };
