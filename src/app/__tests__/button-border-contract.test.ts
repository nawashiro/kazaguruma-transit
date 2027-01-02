import { readFileSync } from "node:fs";
import path from "node:path";

jest.unmock("fs");

const styles = readFileSync(path.resolve(process.cwd(), "src/app/globals.css"), "utf8");

function withoutForcedColors(css: string): string {
  return css.replace(/@media \(forced-colors: active\)\s*\{[\s\S]*?\n\}/g, " ");
}

describe("共通ボタンの装飾枠線", () => {
  it("transit-buttonの枠線を文字色で強制しない", () => {
    const normal = withoutForcedColors(styles);
    expect(normal).not.toMatch(/\.transit-button[^{]*\{[^}]*border-color:\s*currentColor/);
  });
});
