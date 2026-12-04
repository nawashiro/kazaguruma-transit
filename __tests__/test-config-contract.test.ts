import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const repositoryRoot = path.resolve(__dirname, "..");

const TAILWIND_CONFIG_FILES = [
  "tailwind.config.js",
  "tailwind.config.ts",
  "tailwind.config.mjs",
  "tailwind.config.cjs",
];

const REFERENT_SCAN_ROOTS = ["src", "__tests__", "scripts"];
const REFERENT_SCAN_FILES = ["jest.config.js", "jest.setup.js", "jest.setup.api.js"];
const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);
const MOCK_ROOTS = ["__mocks__", path.join("src", "__mocks__")];

function collectSourceFiles(directory: string): string[] {
  if (!existsSync(directory)) {
    return [];
  }

  const entries = readdirSync(directory, { withFileTypes: true }).sort((left, right) =>
    left.name.localeCompare(right.name)
  );

  return entries.flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      return entry.name === "node_modules" ? [] : collectSourceFiles(entryPath);
    }

    return SOURCE_EXTENSIONS.has(path.extname(entry.name)) ? [entryPath] : [];
  });
}

const referentSources = [
  ...REFERENT_SCAN_ROOTS.flatMap((root) =>
    collectSourceFiles(path.join(repositoryRoot, root))
  ),
  ...REFERENT_SCAN_FILES.map((file) => path.join(repositoryRoot, file)).filter(
    (file) => existsSync(file)
  ),
].map((file) => ({
  relativePath: path.relative(repositoryRoot, file).split(path.sep).join("/"),
  source: readFileSync(file, "utf8"),
}));

function collectMockFiles(): string[] {
  return MOCK_ROOTS.flatMap((root) => collectSourceFiles(path.join(repositoryRoot, root)));
}

function readModuleNameMapperTargets(): string[] {
  const configPath = path.join(repositoryRoot, "jest.config.js");
  const configSource = readFileSync(configPath, "utf8");
  const mapperBlock = /moduleNameMapper:\s*\{([\s\S]*?)\n\s*\}/u.exec(configSource)?.[1];

  if (mapperBlock === undefined) {
    throw new Error("jest.config.js に moduleNameMapper の定義が見つからない");
  }

  return [...mapperBlock.matchAll(/<rootDir>\/([^"']+)/gu)].map((match) => match[1]);
}

describe("設定とテスト補助の契約", () => {
  it("Tailwindの設定ファイルを置かない", () => {
    const present = TAILWIND_CONFIG_FILES.filter((file) =>
      existsSync(path.join(repositoryRoot, file))
    );

    expect(present).toEqual([]);
  });

  it("TailwindのテーマをCSSだけで宣言する", () => {
    const globalsCss = readFileSync(
      path.join(repositoryRoot, "src", "app", "globals.css"),
      "utf8"
    );

    expect(globalsCss).toContain('@import "tailwindcss"');
    expect(globalsCss).toContain('@plugin "daisyui"');
  });

  it("jestの対応表は実在するファイルだけを指す", () => {
    const missing = readModuleNameMapperTargets()
      .filter((target) => !target.includes("$"))
      .filter(
        (target) =>
          !statSync(path.join(repositoryRoot, target), { throwIfNoEntry: false })
      );

    expect(missing).toEqual([]);
  });

  it("jestの対応表に解決先を持つ", () => {
    expect(readModuleNameMapperTargets().length).toBeGreaterThan(0);
  });

  it("どのテストからも使われないモックを残さない", () => {
    const unused = collectMockFiles()
      .map((file) => path.relative(repositoryRoot, file).split(path.sep).join("/"))
      .filter((relativePath) => {
        const needle = relativePath.replace(/\.(?:tsx?|jsx?|mjs|cjs)$/u, "");

        return !referentSources.some(
          (referent) =>
            referent.relativePath !== relativePath && referent.source.includes(needle)
        );
      });

    expect(unused).toEqual([]);
  });
});
