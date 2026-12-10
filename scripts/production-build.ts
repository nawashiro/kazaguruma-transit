import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

function readText(filePath: string): string | undefined {
  try {
    return readFileSync(filePath, "utf8");
  } catch {
    return undefined;
  }
}

function readJson(filePath: string): unknown {
  const text = readText(filePath);
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * ビルド結果に影響する入力。`public` は `next start` が実行時に読むため含めない。
 * 環境変数の変更は検出できない。
 */
const BUILD_INPUTS = [
  "src",
  "content",
  "next.config.ts",
  "tsconfig.json",
  "package.json",
  "prisma/schema.prisma",
  "app-config.json",
  "app-config.local.json",
] as const;

function latestMtime(targetPath: string): number | undefined {
  let stats;
  try {
    stats = statSync(targetPath);
  } catch {
    return undefined;
  }
  if (!stats.isDirectory()) {
    return stats.mtimeMs;
  }

  let latest = stats.mtimeMs;
  for (const entry of readdirSync(targetPath, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const child = latestMtime(path.join(targetPath, entry.name));
    if (child !== undefined && child > latest) {
      latest = child;
    }
  }
  return latest;
}

function isBuildFresh(nextDir: string, buildIdPath: string): boolean {
  const buildTime = statSync(buildIdPath).mtimeMs;
  const projectRoot = path.dirname(nextDir);
  for (const input of BUILD_INPUTS) {
    const latest = latestMtime(path.join(projectRoot, input));
    if (latest !== undefined && latest > buildTime) {
      return false;
    }
  }
  return true;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isProductionBuildUsable(nextDir: string): boolean {
  const buildId = readText(path.join(nextDir, "BUILD_ID"));
  if (buildId === undefined || buildId.trim() === "") return false;

  const routesManifest = readJson(path.join(nextDir, "routes-manifest.json"));
  if (!isRecord(routesManifest)) return false;
  if (!Array.isArray(routesManifest.dataRoutes)) return false;
  if (!Array.isArray(routesManifest.dynamicRoutes)) return false;

  const prerenderManifest = readJson(
    path.join(nextDir, "prerender-manifest.json"),
  );
  if (!isRecord(prerenderManifest)) return false;
  if (!isRecord(prerenderManifest.routes)) return false;

  if (!isRecord(readJson(path.join(nextDir, "server", "pages-manifest.json")))) {
    return false;
  }

  return isBuildFresh(nextDir, path.join(nextDir, "BUILD_ID"));
}
