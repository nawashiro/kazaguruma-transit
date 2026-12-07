/** @jest-environment node */

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { PRINT_FONT_LABELS } from "../font-set";
import {
  printFontsAvailable,
  printFontsDirectory,
} from "../test-support/print-fonts";

let directory: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "print-fonts-availability-"));
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

function place(fileName: string): void {
  writeFileSync(join(directory, fileName), "font");
}

describe("printFontsAvailable", () => {
  it("3本がそろっているときだけ真を返す", () => {
    for (const label of PRINT_FONT_LABELS) {
      place(label.fileName);
    }

    expect(printFontsAvailable(directory)).toBe(true);
  });

  it("1本でも欠けているときは偽を返す", () => {
    for (const label of PRINT_FONT_LABELS) {
      place(label.fileName);
    }
    rmSync(join(directory, PRINT_FONT_LABELS[1].fileName));

    expect(printFontsAvailable(directory)).toBe(false);
  });

  it("置き場所が無いときは偽を返す", () => {
    expect(printFontsAvailable(join(directory, "missing"))).toBe(false);
  });
});

describe("printFontsDirectory", () => {
  it("DATA_STATE_DIRの下のcache/fontsを指す", () => {
    expect(printFontsDirectory({ DATA_STATE_DIR: "/var/lib/kazaguruma" }, "/work")).toBe(
      "/var/lib/kazaguruma/cache/fonts",
    );
  });
});
