/** @jest-environment node */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const projectRoot = path.resolve(__dirname, "..");
const TEST_FILE = /\.test\.(?:ts|tsx|mjs|js)$/;
const SOURCE_FILE = /\.(?:ts|tsx|mjs|js)$/;

// テストの正当なモックとして扱うもの。
// - HTMLAnchorElement.prototype.click: jsdom は実ナビゲーションを実装しない
// - URL: createObjectURL を jsdom が実装しない
// - server-only と next/* は jest.mock で仮想モックするため、spyOn の対象にならない
const ALLOWED_MOCK_TARGETS = new Set(["HTMLAnchorElement", "HTMLElement", "URL"]);

function listFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "node_modules" || entry.name === ".next" ? [] : listFiles(full);
    }
    return [full];
  });
}

function relative(file: string): string {
  return path.relative(projectRoot, file).split(path.sep).join("/");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function localImportNames(source: string): Set<string> {
  const names = new Set<string>();
  const pattern = /import\s+(?:type\s+)?(?:(\w+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s*["'](?:\.{1,2}\/|@\/)[^"']+["']/g;
  for (const match of source.matchAll(pattern)) {
    if (match[1]) names.add(match[1]);
    for (const specifier of (match[2] ?? "").split(",")) {
      const name = specifier.trim().split(/\s+as\s+/).pop()?.trim();
      if (name) names.add(name);
    }
  }
  return names;
}

// テストファイル名と一致するローカルモジュールを、そのテストの対象とみなす。
function subjectModules(file: string, source: string): { specifier: string; names: string[] }[] {
  const stem = path.basename(file).split(".test.")[0];
  const subjects: { specifier: string; names: string[] }[] = [];
  const pattern = /import\s+(?:type\s+)?(?:(\w+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s*["'](\.[^"']+|@\/[^"']+)["']/g;
  for (const match of source.matchAll(pattern)) {
    const specifier = match[3];
    const base = path.basename(specifier);
    if (base !== stem && !stem.startsWith(`${base}.`)) continue;
    const names: string[] = [];
    if (match[1]) names.push(match[1]);
    for (const specifierName of (match[2] ?? "").split(",")) {
      const name = specifierName.trim().split(/\s+as\s+/).pop()?.trim();
      if (name) names.push(name);
    }
    subjects.push({ specifier, names });
  }
  return subjects;
}

const testFiles = [
  path.join(projectRoot, "src"),
  path.join(projectRoot, "__tests__"),
  path.join(projectRoot, "scripts"),
].flatMap(listFiles).filter((file) => TEST_FILE.test(file));

const productionFiles = [
  path.join(projectRoot, "src"),
  path.join(projectRoot, "scripts"),
  path.join(projectRoot, "jest.config.js"),
  path.join(projectRoot, "next.config.ts"),
  path.join(projectRoot, "prisma.config.ts"),
].flatMap((entry) => (entry.endsWith(".js") || entry.endsWith(".ts") ? [entry] : listFiles(entry)));

const libFiles = listFiles(path.join(projectRoot, "src", "lib")).filter(
  (file) => file.endsWith(".ts") && !TEST_FILE.test(file) && !file.includes(`${path.sep}__tests__${path.sep}`) && !file.includes(`${path.sep}test-support${path.sep}`),
);

describe("テストのオラクル", () => {
  it("対象実装自身をモックしない", () => {
    const violations: string[] = [];
    for (const file of testFiles) {
      const source = readFileSync(file, "utf8");
      const imported = localImportNames(source);
      for (const match of source.matchAll(/jest\.spyOn\(\s*([A-Za-z_$][\w$]*)\s*\.prototype\s*,/g)) {
        if (imported.has(match[1]) && !ALLOWED_MOCK_TARGETS.has(match[1])) {
          violations.push(`${relative(file)}: ${match[1]}.prototype`);
        }
      }
      for (const { specifier, names } of subjectModules(file, source)) {
        if (new RegExp(`jest\\.mock\\(\\s*["']${escapeRegExp(specifier)}["']`).test(source)) {
          violations.push(`${relative(file)}: jest.mock(${specifier})`);
        }
        for (const name of names) {
          if (new RegExp(`jest\\.spyOn\\(\\s*${escapeRegExp(name)}\\s*,`).test(source)) {
            violations.push(`${relative(file)}: spyOn(${name})`);
          }
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("テストからしか参照されないモジュールを残さない", () => {
    const sources = productionFiles
      .filter((file) => SOURCE_FILE.test(file))
      .map((file) => ({ file, source: readFileSync(file, "utf8") }));
    const orphans = libFiles.filter((file) => {
      const moduleName = path.basename(file, ".ts");
      const pattern = new RegExp(`(?:from\\s*|import\\s*\\(\\s*)["'][^"']*/${moduleName}["']`);
      return !sources.some(({ file: candidate, source }) => candidate !== file && pattern.test(source));
    });
    expect(orphans.map(relative)).toEqual([]);
  });
});
