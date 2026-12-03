import path from "node:path";

/**
 * 索引の置き場所。起動時の準備が`DATA_STATE_DIR`へ書き出す。既定はリポジトリ
 * 直下の`data/state/`で、本番コンテナはボリュームを当てる。
 */
export function resolveGeocodeIndexPath(
  env: Record<string, string | undefined> = process.env,
  cwd: string = process.cwd(),
): string {
  const configured = env.DATA_STATE_DIR;
  const directory =
    typeof configured === "string" && configured.trim().length > 0
      ? configured
      : path.join("data", "state");
  return path.isAbsolute(directory)
    ? path.join(directory, "geocode-index.json")
    : path.join(cwd, directory, "geocode-index.json");
}
