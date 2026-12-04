import { readFile } from "fs/promises";
import path from "path";
import { SERVER_EXTERNAL_PACKAGES } from "@/lib/license/external-server-packages";
import { DependencyLicenseEntry } from "@/types/license";

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function normalizeLicense(value: unknown): string {
  return text(value) ?? "UNKNOWN";
}

function fromRecord(packageName: string, value: unknown): DependencyLicenseEntry {
  const record = (value ?? {}) as Record<string, unknown>;
  return {
    packageName,
    version: text(record.version) ?? "unknown",
    license: normalizeLicense(record.license ?? record.licenses),
    author: text(record.author),
    repository: text(record.repository),
    homepage: text(record.homepage),
  };
}

function fromPluginRow(value: unknown): DependencyLicenseEntry | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const record = value as Record<string, unknown>;
  const packageName = text(record.name);
  if (!packageName) {
    return null;
  }

  return {
    packageName,
    version: text(record.version) ?? "unknown",
    license: normalizeLicense(record.license),
    author: text(record.author),
    repository: text(record.repository),
    homepage: text(record.homepage),
  };
}

/**
 * バンドルに含まれないため webpack-license-plugin が拾わない依存。
 * いずれもサーバーの実行時にだけ読み込む。版とライセンス名は導入済みの
 * node_modules から読む。
 */
async function readExternalServerDependencies(
  nodeModulesDirectory: string,
): Promise<DependencyLicenseEntry[]> {
  const entries = await Promise.all(
    SERVER_EXTERNAL_PACKAGES.map((packageName) =>
      readInstalledManifest(nodeModulesDirectory, packageName),
    ),
  );

  return entries.filter(
    (entry): entry is DependencyLicenseEntry => entry !== null,
  );
}

async function readInstalledManifest(
  nodeModulesDirectory: string,
  packageName: string,
): Promise<DependencyLicenseEntry | null> {
  try {
    const raw = await readFile(
      path.join(nodeModulesDirectory, ...packageName.split("/"), "package.json"),
      "utf8",
    );
    return fromRecord(packageName, JSON.parse(raw));
  } catch {
    return null;
  }
}

function mergeDependencyLicenses(
  primary: DependencyLicenseEntry[],
  supplemental: readonly DependencyLicenseEntry[],
): DependencyLicenseEntry[] {
  const seen = new Set(primary.map((entry) => entry.packageName));
  return [
    ...primary,
    ...supplemental.filter((entry) => !seen.has(entry.packageName)),
  ].sort((a, b) => a.packageName.localeCompare(b.packageName));
}

export function parseDependencyLicenses(raw: unknown): DependencyLicenseEntry[] {
  if (Array.isArray(raw)) {
    return raw
      .map((value) => fromPluginRow(value))
      .filter((value): value is DependencyLicenseEntry => value !== null)
      .sort((a, b) => a.packageName.localeCompare(b.packageName));
  }

  if (!raw || typeof raw !== "object") {
    return [];
  }

  const report = raw as Record<string, unknown>;
  const container =
    (report.dependencies as Record<string, unknown> | undefined) ??
    (report.packages as Record<string, unknown> | undefined) ??
    report;

  return Object.entries(container)
    .filter(([key, value]) => key !== "generatedAt" && value && typeof value === "object")
    .map(([packageName, value]) => fromRecord(packageName, value))
    .sort((a, b) => a.packageName.localeCompare(b.packageName));
}

export async function loadDependencyLicenses(
  filePath:
    | string
    | string[] = [
    path.join(process.cwd(), ".next/server/public/licenses/dependencies.json"),
    path.join(process.cwd(), ".next/public/licenses/dependencies.json"),
    path.join(process.cwd(), "public/licenses/dependencies.json"),
  ],
  nodeModulesDirectory: string = path.join(process.cwd(), "node_modules"),
): Promise<DependencyLicenseEntry[]> {
  const candidates = Array.isArray(filePath) ? filePath : [filePath];
  const external = await readExternalServerDependencies(nodeModulesDirectory);

  for (const candidate of candidates) {
    try {
      const raw = await readFile(candidate, "utf8");
      return mergeDependencyLicenses(
        parseDependencyLicenses(JSON.parse(raw)),
        external,
      );
    } catch {
      // try next candidate
    }
  }

  return mergeDependencyLicenses([], external);
}
