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

  it("バッジのルビは高さを変えず、注釈を上へ逃がす", () => {
    expect(readTopLevelRule("\\.badge rt")).toMatch(/top:\s*-\d/);
    expect(globalsCss).not.toMatch(
      /\.badge:has\(ruby\)\s*\{[^}]*height:\s*auto/,
    );
    expect(readTopLevelRule("rt")).not.toMatch(/margin(?:-[a-z-]+)?\s*:/);
  });

  it("バッジの基底文字はルビで折り返さない", () => {
    expect(readTopLevelRule("\\.badge:has\\(ruby\\)")).toMatch(
      /white-space:\s*nowrap/,
    );
  });

  it("ボタンのルビはボタンの文字色で読む", () => {
    expect(readTopLevelRule("\\.btn rt")).toMatch(/color:\s*currentColor/);
  });

  it("フッターの規約リンクはルビの行の高さを詰める", () => {
    const rule = globalsCss.match(/\.site-footer-link ruby\s*\{([^}]*)\}/);
    expect(rule?.[1]).toMatch(/line-height:\s*1\.5/);
  });

  it("経路結果のスコープではルビの行の高さを詰める", () => {
    const rule = globalsCss.match(/\.route-result ruby\s*\{([^}]*)\}/);
    expect(rule?.[1]).toMatch(/line-height:\s*2(?:\.\d+)?/);
    const value = rule?.[1].match(/line-height:\s*([\d.]+)/)?.[1];
    expect(Number(value)).toBeLessThan(2.5);
  });

  it("経路結果の警告行はルビが有効なときだけ上余白を取る", () => {
    const rule = globalsCss.match(
      /html:not\(\[data-ruby="off"\]\)\s+\.route-result\s+\.walk-warning-row\s*\{([^}]*)\}/,
    );
    const paddingTop = rule?.[1]?.match(/padding-top:\s*([^;]+)/);

    expect(paddingTop?.[1]).toBeTruthy();
    expect(paddingTop?.[1]).not.toMatch(/^0(?:\.0+)?(?:rem|em|px)?\s*$/);
    expect(globalsCss).not.toMatch(
      /(?:^|\n)\.route-result\s+\.walk-warning-row\s*\{[^}]*padding-top/,
    );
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

  it("ボタンとタブの上方向の補正はルビが有効なときだけに掛ける", () => {
    expect(globalsCss).toMatch(
      /html:not\(\[data-ruby="off"\]\)\s+\.btn:has\(ruby\)\s*\{[^}]*padding-top:\s*0\.5em/,
    );
    expect(globalsCss).toMatch(
      /html:not\(\[data-ruby="off"\]\)\s+\.tab:has\(ruby\)\s*\{[^}]*padding-top:\s*0\.2em/,
    );
    expect(globalsCss).not.toMatch(/(?:^|\n)\.btn:has\(ruby\)\s*\{/);
    expect(globalsCss).not.toMatch(/(?:^|\n)\.tab:has\(ruby\)\s*\{/);
  });
});
