/** @jest-environment node */

import { readFileSync } from "node:fs";
import postcss from "postcss";

it("defines brand colors only in the project theme definitions", () => {
  const css = postcss.parse(readFileSync("src/app/globals.css", "utf8"));

  let count = 0;
  css.walkDecls(/^--color-(primary|secondary)(-content)?$/, (declaration) => {
    count += 1;
    const parent = declaration.parent;
    expect(parent?.type).toBe("atrule");
    if (parent === undefined || parent.type !== "atrule") return;
    expect(parent.name).toBe("plugin");
    expect(parent.params).toBe('"daisyui/theme"');
    expect(parent.toString()).toMatch(/name:\s*"kazaguruma-(light|dark)"/);
  });
  expect(count).toBe(8);
});

it("defines focus colors only in the light and dark theme scopes", () => {
  const css = postcss.parse(readFileSync("src/app/globals.css", "utf8"));

  let count = 0;
  css.walkDecls(/^--focus-color(-light)?$/, (declaration) => {
    count += 1;
    const parent = declaration.parent;
    expect(parent?.type).toBe("rule");
    if (parent === undefined || parent.type !== "rule") return;
    expect([":root", '[data-theme="kazaguruma-dark"]']).toContain(
      parent.selector,
    );
  });
  expect(count).toBe(4);
});
