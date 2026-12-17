import { readFileSync } from "node:fs";
import path from "node:path";

const globalsCss = readFileSync(
  path.resolve(process.cwd(), "src/app/globals.css"),
  "utf8",
);

function readTopLevelRule(selector: string): string {
  const rule = globalsCss.match(
    new RegExp(`(?:^|\\n)${selector}\\s*\\{([^}]*)\\}`, "m"),
  );

  return rule?.[1] ?? "";
}

describe("ルビのアクセシビリティCSS契約", () => {
  it("rtのmarginではなくrubyのline-heightで本文との間隔を確保する", () => {
    const rubyRule = readTopLevelRule("ruby");
    const rtRule = readTopLevelRule("rt");

    expect(rubyRule).toMatch(/line-height:\s*[^;]+/);
    expect(rtRule).not.toMatch(
      /margin(?:-(?:top|bottom|block-start|block-end))?\s*:/,
    );
  });

  it("切替ボタンはポインターで押せることを示す", () => {
    expect(readTopLevelRule("\\.my-toggle")).toMatch(/cursor:\s*pointer/);
  });

  it("カテゴリタブではDaisyUIの半透明色より本文色を優先する", () => {
    expect(globalsCss).toMatch(
      /\.tabs\.tabs-box\s*>\s*\.tab\.text-base-content\s*\{[\s\S]*?color:\s*var\(--color-base-content\)/,
    );
  });

  it("バッジのルビはページの本文色で読む", () => {
    expect(readTopLevelRule("\\.badge rt")).toMatch(
      /color:\s*var\(--color-base-content\)/,
    );
  });

  it("ボタンのルビはボタンの文字色で読む", () => {
    expect(readTopLevelRule("\\.btn rt")).toMatch(/color:\s*currentColor/);
  });
});

describe("ルビ表示の切り替えのCSS契約", () => {
  it("無効のときだけ読みを隠し、既定では表示する", () => {
    expect(globalsCss).toMatch(
      /html\[data-ruby="off"\]\s+rt\s*\{[^}]*display:\s*none/,
    );
    expect(globalsCss).not.toMatch(/(?:^|\n)rt\s*\{[^}]*display:\s*none/m);
  });

  it("無効のときはルビの行の高さを本文に戻す", () => {
    expect(globalsCss).toMatch(
      /html\[data-ruby="off"\]\s+ruby\s*\{[^}]*line-height:\s*1\.5/,
    );
  });

  it("切替ボタンは属性に応じてどちらか一方の文字だけを表示する", () => {
    expect(globalsCss).toMatch(
      /html\[data-ruby="off"\]\s+\.ruby-toggle-on[\s\S]*?display:\s*none/,
    );
    expect(globalsCss).toMatch(
      /html:not\(\[data-ruby="off"\]\)\s+\.ruby-toggle-off[\s\S]*?display:\s*none/,
    );
  });
});
