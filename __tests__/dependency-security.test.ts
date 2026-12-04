import { existsSync, readFileSync, readdirSync } from "node:fs";
import { builtinModules } from "node:module";
import { dirname, join, relative } from "node:path";

import nextConfig from "../next.config";

// typescriptは読み込み時にfsの実装を要求する。jest.setup.jsのfsモックは
// node:fsを使うこのテストに影響しないが、typescriptの内部requireには効く。
jest.unmock("fs");
const { preProcessFile } = jest.requireActual<typeof import("typescript")>("typescript");

interface PackageManifest {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  version?: string;
  overrides?: {
    next?: Record<string, string>;
    "@prisma/config"?: Record<string, string>;
  };
}

function readPackageManifest(packagePath: string): PackageManifest {
  return JSON.parse(readFileSync(packagePath, "utf8")) as PackageManifest;
}

function readInstalledPackageVersion(packageName: string): string {
  let packageJsonPath: string;

  try {
    packageJsonPath = require.resolve(`${packageName}/package.json`);
  } catch {
    packageJsonPath = join(
      dirname(require.resolve(packageName)),
      "..",
      "package.json"
    );
  }

  expect(existsSync(packageJsonPath)).toBe(true);
  return readPackageManifest(packageJsonPath).version ?? "0.0.0";
}

function getDeclaredMinimumVersion(range: string | undefined): string {
  return range?.replace(/^[~^]/, "") ?? "0.0.0";
}

function isVersionAtLeast(version: string, minimumVersion: string): boolean {
  const versionParts = version.split(".").map(Number);
  const minimumVersionParts = minimumVersion.split(".").map(Number);

  for (let index = 0; index < minimumVersionParts.length; index += 1) {
    const difference = versionParts[index] - minimumVersionParts[index];

    if (difference !== 0) {
      return difference > 0;
    }
  }

  return true;
}

const REMOVED_UNUSED_DEPENDENCIES = [
  "luxon",
  "@types/luxon",
  "isomorphic-fetch",
  "iron-session",
  "react-to-print",
  "@types/nodemailer",
  "jest-localstorage-mock",
] as const;

describe("dependency security", () => {
  it("does not declare the unused vulnerable PDF and session packages", () => {
    const packageJson = readPackageManifest(join(__dirname, "..", "package.json"));

    expect(packageJson.dependencies).not.toHaveProperty("jspdf");
    expect(packageJson.dependencies).not.toHaveProperty("next-iron-session");
  });

  it("does not redeclare the dependencies removed for having no reference", () => {
    const packageJson = readPackageManifest(join(__dirname, "..", "package.json"));
    const declared = {
      ...packageJson.dependencies,
      ...packageJson.devDependencies,
    };

    expect(
      REMOVED_UNUSED_DEPENDENCIES.filter((name) => name in declared)
    ).toEqual([]);
  });

  it("keeps type-only packages out of the production dependencies", () => {
    const packageJson = readPackageManifest(join(__dirname, "..", "package.json"));

    expect(
      Object.keys(packageJson.dependencies ?? {}).filter((name) =>
        name.startsWith("@types/")
      )
    ).toEqual([]);
  });

  it("declares patched versions for externally reachable server dependencies", () => {
    const packageJson = readPackageManifest(join(__dirname, "..", "package.json"));

    expect(
      isVersionAtLeast(
        getDeclaredMinimumVersion(packageJson.dependencies?.next),
        "15.5.28"
      )
    ).toBe(true);
    expect(
      isVersionAtLeast(
        getDeclaredMinimumVersion(packageJson.overrides?.next?.sharp),
        "0.35.5"
      )
    ).toBe(true);
    expect(
      isVersionAtLeast(
        getDeclaredMinimumVersion(packageJson.devDependencies?.puppeteer),
        "25.10.0"
      )
    ).toBe(true);
    expect(packageJson.dependencies).not.toHaveProperty(
      "transit-departures-widget"
    );
    expect(packageJson.devDependencies).not.toHaveProperty("@types/puppeteer");
  });

  it("resolves patched versions for externally reachable server dependencies", () => {
    expect(isVersionAtLeast(readInstalledPackageVersion("next"), "15.5.28")).toBe(
      true
    );
    expect(
      isVersionAtLeast(readInstalledPackageVersion("puppeteer"), "25.10.0")
    ).toBe(true);
  });

  it("resolves Next.js dependencies to patched versions", () => {
    const nextPackageDirectory = dirname(require.resolve("next/package.json"));
    const postcssPackagePath = require.resolve("postcss/package.json", {
      paths: [nextPackageDirectory],
    });
    const postcssVersion = readPackageManifest(postcssPackagePath).version;

    expect(postcssVersion).toBeDefined();
    expect(isVersionAtLeast(postcssVersion ?? "0.0.0", "8.5.23")).toBe(true);
    const sharpPackagePath = join(
      dirname(require.resolve("sharp", { paths: [nextPackageDirectory] })),
      "..",
      "package.json"
    );
    const sharpVersion = readPackageManifest(sharpPackagePath).version;

    expect(sharpVersion).toBeDefined();
    expect(isVersionAtLeast(sharpVersion ?? "0.0.0", "0.35.5")).toBe(true);
    expect(
      isVersionAtLeast(readInstalledPackageVersion("nanoid"), "3.3.18")
    ).toBe(true);
  });

  it("declares the patched PDF and image-optimization dependencies", () => {
    const packageJson = readPackageManifest(join(__dirname, "..", "package.json"));

    expect(packageJson.dependencies).toHaveProperty("pdfkit");
    expect(packageJson.dependencies).not.toHaveProperty("maplibre-gl");
    expect(packageJson.dependencies).not.toHaveProperty("puppeteer");
    expect(packageJson.devDependencies).toHaveProperty("puppeteer");
    expect(
      isVersionAtLeast(
        getDeclaredMinimumVersion(packageJson.dependencies?.next),
        "15.5.29"
      )
    ).toBe(true);
    expect(
      isVersionAtLeast(
        getDeclaredMinimumVersion(packageJson.devDependencies?.["eslint-config-next"]),
        "15.5.29"
      )
    ).toBe(true);
  });

  it("resolves the installed PDF and image-optimization dependencies", () => {
    expect(readInstalledPackageVersion("pdfkit")).toBeDefined();
    expect(
      isVersionAtLeast(readInstalledPackageVersion("next"), "15.5.29")
    ).toBe(true);
  });

  it("resolves the effect used by the Prisma CLI to a patched version", () => {
    const prismaConfigDirectory = dirname(
      require.resolve("@prisma/config/package.json")
    );
    const effectPackagePath = require.resolve("effect/package.json", {
      paths: [prismaConfigDirectory],
    });
    const effectVersion = readPackageManifest(effectPackagePath).version;

    expect(effectVersion).toBeDefined();
    expect(isVersionAtLeast(effectVersion ?? "0.0.0", "3.22.1")).toBe(true);
  });
});

const SCANNED_ROOTS = ["src", "scripts"] as const;
const SCANNED_EXTENSIONS = /\.(ts|tsx|mjs)$/;
// Next.js はserverExternalPackagesを型解決の対象から外し、next/types/global.d.tsで
// 仮想モジュールとして宣言する。node_modulesには実体を持たない。
const COMPILER_VIRTUAL_MODULES = new Set(["server-only", "client-only"]);

function listSourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = join(directory, entry.name);

    if (entry.isDirectory()) {
      return listSourceFiles(entryPath);
    }

    return SCANNED_EXTENSIONS.test(entry.name) ? [entryPath] : [];
  });
}

function packageNameOf(specifier: string): string {
  return specifier.startsWith("@")
    ? specifier.split("/").slice(0, 2).join("/")
    : specifier.split("/")[0];
}

function isLocalSpecifier(specifier: string): boolean {
  return (
    specifier.startsWith(".") ||
    specifier.startsWith("@/") ||
    specifier.startsWith("node:") ||
    builtinModules.includes(specifier)
  );
}

function findUndeclaredImports(
  rootDirectory: string,
  declared: ReadonlySet<string>
): Array<{ packageName: string; files: string[] }> {
  const filesByPackage = new Map<string, Set<string>>();

  for (const root of SCANNED_ROOTS) {
    for (const filePath of listSourceFiles(join(rootDirectory, root))) {
      const source = readFileSync(filePath, "utf8");
      const { importedFiles } = preProcessFile(source, true, true);

      for (const { fileName } of importedFiles) {
        if (isLocalSpecifier(fileName)) {
          continue;
        }

        const packageName = packageNameOf(fileName);

        if (declared.has(packageName) || COMPILER_VIRTUAL_MODULES.has(packageName)) {
          continue;
        }

        const files = filesByPackage.get(packageName) ?? new Set<string>();
        files.add(relative(rootDirectory, filePath));
        filesByPackage.set(packageName, files);
      }
    }
  }

  return [...filesByPackage.entries()]
    .map(([packageName, files]) => ({
      packageName,
      files: [...files].sort(),
    }))
    .sort((a, b) => a.packageName.localeCompare(b.packageName));
}

describe("declared dependencies", () => {
  const rootDirectory = join(__dirname, "..");
  const packageJson = readPackageManifest(join(rootDirectory, "package.json"));
  const declared = new Set([
    ...Object.keys(packageJson.dependencies ?? {}),
    ...Object.keys(packageJson.devDependencies ?? {}),
  ]);

  it("declares every package that src and scripts import directly", () => {
    expect(findUndeclaredImports(rootDirectory, declared)).toEqual([]);
  });

  it("declares every package named in serverExternalPackages", () => {
    const externalPackages = nextConfig.serverExternalPackages ?? [];
    const undeclared = externalPackages.filter((name) => !declared.has(name));

    expect(externalPackages).not.toHaveLength(0);
    expect(undeclared).toEqual([]);
  });
});
