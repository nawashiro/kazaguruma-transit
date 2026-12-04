/**
 * ビルドで束ねず、実行時にnode_modulesから読む依存。
 * next.config.tsのserverExternalPackagesとライセンス一覧の両方がここを参照する。
 */
export const SERVER_EXTERNAL_PACKAGES = [
  "@prisma/adapter-better-sqlite3",
  "opening_hours",
  "pdfkit",
  "fontkit",
] as const;
