/** @jest-environment node */

import { resolvePrintFontDirectory } from "../font-paths";

describe("resolvePrintFontDirectory", () => {
  it("既定ではdata/state/cache/fontsを指す", () => {
    expect(resolvePrintFontDirectory({}, "/work")).toBe(
      "/work/data/state/cache/fonts",
    );
  });

  it("DATA_STATE_DIRの相対パスをcwdから解決する", () => {
    expect(resolvePrintFontDirectory({ DATA_STATE_DIR: ".jest/state" }, "/work")).toBe(
      "/work/.jest/state/cache/fonts",
    );
  });

  it("DATA_STATE_DIRの絶対パスはそのまま使う", () => {
    expect(
      resolvePrintFontDirectory({ DATA_STATE_DIR: "/var/lib/kazaguruma" }, "/work"),
    ).toBe("/var/lib/kazaguruma/cache/fonts");
  });

  it("空のDATA_STATE_DIRは既定として扱う", () => {
    expect(resolvePrintFontDirectory({ DATA_STATE_DIR: "  " }, "/work")).toBe(
      "/work/data/state/cache/fonts",
    );
  });
});
