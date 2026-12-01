import path from "node:path";

/**
 * 印刷用フォントの置き場所。準備の処理が`DATA_STATE_DIR`共同じ根へ書き出す。
 * 置き場所を分けると、組版と準備で別のファイルを読む事故になるため、
 * 状態の置き場所の決め方に揃える。
 */
export function resolvePrintFontDirectory(
  env: Record<string, string | undefined> = process.env,
  cwd: string = process.cwd(),
): string {
  const configured = env.DATA_STATE_DIR;
  const directory =
    typeof configured === "string" && configured.trim().length > 0
      ? configured
      : path.join("data", "state");
  return path.isAbsolute(directory)
    ? path.join(directory, "cache", "fonts")
    : path.join(cwd, directory, "cache", "fonts");
}
