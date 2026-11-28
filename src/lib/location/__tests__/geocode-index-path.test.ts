import path from "node:path";

import { resolveGeocodeIndexPath } from "../geocode-index-path";

describe("resolveGeocodeIndexPath", () => {
  it("既定ではdata/stateの索引を指す", () => {
    expect(resolveGeocodeIndexPath({}, "/work")).toBe(
      path.join("/work", "data", "state", "geocode-index.json"),
    );
  });

  it("DATA_STATE_DIRの相対パスはcwdから解決する", () => {
    expect(resolveGeocodeIndexPath({ DATA_STATE_DIR: ".jest/state" }, "/work")).toBe(
      path.join("/work", ".jest/state", "geocode-index.json"),
    );
  });

  it("DATA_STATE_DIRの絶対パスはそのまま使う", () => {
    expect(
      resolveGeocodeIndexPath({ DATA_STATE_DIR: "/var/lib/kazaguruma" }, "/work"),
    ).toBe(path.join("/var/lib/kazaguruma", "geocode-index.json"));
  });
});
