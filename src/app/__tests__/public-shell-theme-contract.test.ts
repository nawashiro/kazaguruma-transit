import { readFileSync } from "node:fs";
import path from "node:path";

jest.unmock("fs");

const styles = readFileSync(
  path.resolve(process.cwd(), "src/app/globals.css"),
  "utf8",
);

function parseProperties(block: string): Record<string, string> {
  return Object.fromEntries(
    [...block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((match) => [
      match[1],
      match[2].trim().toLowerCase(),
    ]),
  );
}

function parseDeclarations(block: string): Record<string, string> {
  return Object.fromEntries(
    [...block.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)].map((match) => [
      match[1].toLowerCase(),
      match[2].trim().toLowerCase(),
    ]),
  );
}

function themeProperties(name: string): Record<string, string> {
  const blocks = [
    ...styles.matchAll(/@plugin\s+"daisyui\/theme"\s*\{([\s\S]*?)\n\}/g),
  ];
  const block = blocks.find((match) =>
    new RegExp(`name\\s*:\\s*"${name}"`).test(match[1]),
  );
  if (!block) throw new Error(`theme ${name} was not found`);
  return parseProperties(block[1]);
}

function selectorProperties(selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = styles.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`selector ${selector} was not found`);
  return parseDeclarations(match[1]);
}

function luminance(hex: string): number {
  const channels = hex
    .replace("#", "")
    .match(/../g)!
    .map((value) => Number.parseInt(value, 16) / 255)
    .map((value) =>
      value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4,
    );
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function hexChannels(hex: string): string[] {
  const channels = hex.replace("#", "").match(/../g);
  if (channels === null || channels.length !== 3) {
    throw new Error(`unexpected color ${hex}`);
  }
  return channels;
}

function contrast(first: string, second: string): number {
  const left = luminance(first);
  const right = luminance(second);
  return (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05);
}

function expectContrast(
  palette: Record<string, string>,
  foreground: string,
  background: string,
  minimum: number,
): void {
  const first = palette[foreground];
  const second = palette[background];
  if (!first || !second) {
    throw new Error(`missing color ${foreground} or ${background}`);
  }
  expect(contrast(first, second)).toBeGreaterThanOrEqual(minimum);
}

describe("公開シェルのテーマ契約", () => {
  const light = {
    ...themeProperties("kazaguruma-light"),
    ...selectorProperties(":root"),
  };
  const dark = {
    ...themeProperties("kazaguruma-dark"),
    ...selectorProperties('[data-theme="kazaguruma-dark"]'),
  };

  it("既存のcupcakeを参照せず、プロジェクト用のライト／ダークテーマを持つ", () => {
    expect(styles).not.toContain("cupcake");
    expect(styles).toMatch(
      /@custom-variant dark \(&:where\(\[data-theme=kazaguruma-dark\]/,
    );
    expect(themeProperties("kazaguruma-light")).toMatchObject({
      "--color-base-100": "#ffffff",
      "--color-base-300": "#eef4f1",
      "--color-primary": "#0d5a52",
      "--color-primary-content": "#ffffff",
    });
    expect(themeProperties("kazaguruma-dark")).toMatchObject({
      "--color-base-100": "#12201c",
      "--color-base-300": "#0b1512",
      "--color-primary": "#8adbcf",
      "--color-primary-content": "#06211d",
    });
  });

  it("ライト／ダークの本文と補助文は4.5:1以上、操作境界は3:1以上である", () => {
    for (const palette of [light, dark]) {
      expectContrast(palette, "--color-base-content", "--color-base-100", 4.5);
      expectContrast(palette, "--color-base-content", "--color-base-300", 4.5);
      expectContrast(palette, "--ink-2", "--color-base-100", 4.5);
      expectContrast(palette, "--ink-2", "--color-base-300", 4.5);
      expectContrast(palette, "--ink-3", "--color-base-100", 4.5);
      expectContrast(palette, "--ink-3", "--color-base-300", 4.5);
      expectContrast(palette, "--color-primary", "--color-base-100", 4.5);
      expectContrast(palette, "--color-primary", "--color-base-300", 4.5);
      expectContrast(palette, "--color-primary", "--color-base-200", 3);
      expectContrast(palette, "--color-primary-content", "--color-primary", 4.5);
      expectContrast(palette, "--control-line", "--color-base-100", 3);
      expectContrast(palette, "--control-line", "--color-base-200", 3);
      expectContrast(palette, "--control-line", "--color-base-300", 3);
      expectContrast(palette, "--focus", "--color-base-100", 3);
      expectContrast(palette, "--focus", "--color-base-300", 3);
      expectContrast(palette, "--color-primary", "--selected", 4.5);
    }
  });

  it("状態色とその文字色はライト／ダークで読める組み合わせにする", () => {
    for (const palette of [light, dark]) {
      for (const role of ["success", "warning", "error", "info"]) {
        expectContrast(
          palette,
          `--color-${role}-content`,
          `--color-${role}`,
          4.5,
        );
        expectContrast(palette, `--color-${role}`, "--color-base-100", 4.5);
      }
      expectContrast(palette, "--color-neutral-content", "--color-neutral", 4.5);
      expectContrast(
        palette,
        "--color-secondary-content",
        "--color-secondary",
        4.5,
      );
      expectContrast(palette, "--color-accent-content", "--color-accent", 4.5);
    }
  });

  it("neutralはライト／ダークとも無彩色である", () => {
    for (const palette of [light, dark]) {
      const channels = hexChannels(palette["--color-neutral"]);
      expect(new Set(channels).size).toBe(1);
    }
  });

  it("操作部品の境界をTailwindのcontrol-lineとして使える", () => {
    expect(styles).toMatch(
      /@theme inline\s*\{[\s\S]*--color-control-line:\s*var\(--control-line\)/,
    );
  });

  it("選択タブとセカンダリボタンは薄い面を残して境界で状態を示す", () => {
    const ring = styles.match(
      /\.tabs\.tabs-box\s*>\s*:is\(\.tab-active,\s*\[aria-selected="true"\]\)::after\s*\{([^}]*)\}/,
    );
    if (ring === null) {
      throw new Error("selected tab ring rule was not found");
    }
    expect(parseDeclarations(ring[1])).toMatchObject({
      border: "2px solid var(--color-primary)",
      "pointer-events": "none",
    });
    expect(selectorProperties(".btn-secondary")).toMatchObject({
      "border-color": "var(--control-line)",
    });
  });

  it("文字拡大時にフォームと折りたたみの列が最小内容幅で横へ広がらない", () => {
    expect(styles).toMatch(
      /\.fieldset,\s*\.collapse\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
    );
  });

  it("htmlはヘッダ高のCSS変数でアンカー位置を下げる", () => {
    expect(selectorProperties("html")).toMatchObject({
      "scroll-padding-top":
        "calc(var(--site-header-height, 4rem) + 0.5rem)",
    });
  });
});
