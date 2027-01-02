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

  it("ヘッダーの表示操作はトグルスイッチの境界を操作部品の境界色で示す", () => {
    expect(globalsCss).toMatch(
      /\.toggle\s*\{[^}]*border-color:\s*var\(--control-line\)/,
    );
  });

  it("ヘッダーへ移した表示操作を固定せず、本文に固定ボタン用の余白を残さない", () => {
    expect(globalsCss).not.toMatch(/\.my-toggle/);
    expect(globalsCss).not.toMatch(
      /#main-content\s*\{[^}]*padding-bottom/,
    );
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

  it("フッターの規約リンクはルビの行の高さを詰める", () => {
    const rule = globalsCss.match(/\.site-footer-link ruby\s*\{([^}]*)\}/);
    expect(rule?.[1]).toMatch(/line-height:\s*1\.5/);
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

  it("旧来の専用ボタンと表示切替用の文字を残さない", () => {
    expect(globalsCss).not.toMatch(/\.ruby-toggle-(?:on|off)/);
  });
});
