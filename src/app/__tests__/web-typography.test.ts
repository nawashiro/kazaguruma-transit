import { readFileSync } from "node:fs";
import path from "node:path";

// jest.setup.js mocks fs for API tests; read the real files here.
jest.unmock("fs");

const root = process.cwd();
const layout = readFileSync(path.join(root, "src/app/layout.tsx"), "utf8");
const globals = readFileSync(path.join(root, "src/app/globals.css"), "utf8");

describe("画面の和文書体", () => {
  it("ルートでNoto Sans JPの可変フォントを読み込む", () => {
    expect(layout).toMatch(/from\s+"next\/font\/google"/);
    expect(layout).toMatch(/\bNoto_Sans_JP\b/);
    expect(layout).toMatch(/weight:\s*"variable"/);
    expect(layout).toMatch(/subsets:\s*\["latin"\]/);
    expect(layout).toMatch(/display:\s*"swap"/);
    expect(layout).toMatch(/--font-noto-sans-jp/);
    expect(layout).toMatch(/--font-geist-mono/);
  });

  it("Geist Sansの読み込みを残さない", () => {
    expect(layout).not.toMatch(/\bGeist\b(?!_Mono)/);
  });

  it("本文はNotoで組み、Arialに委ねない", () => {
    expect(globals).toMatch(/--font-sans:\s*var\(--font-noto-sans-jp\)/);
    expect(globals).toMatch(/body\s*{[^}]*font-family:\s*var\(--font-sans\)/);
    expect(globals).not.toMatch(/--font-geist-sans/);
    expect(globals).not.toMatch(/\bArial\b/i);
  });
});
