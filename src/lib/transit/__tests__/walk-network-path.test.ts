import path from "node:path";

import { resolveWalkNetworkPath } from "../walk-network";

describe("resolveWalkNetworkPath", () => {
  it("既定ではdata/stateの徒歩ネットワークを指す", () => {
    expect(resolveWalkNetworkPath({}, "/work")).toBe(
      path.join("/work", "data", "state", "walk-network.json"),
    );
  });

  it("DATA_STATE_DIRの相対パスはcwdから解決する", () => {
    expect(
      resolveWalkNetworkPath({ DATA_STATE_DIR: ".jest/state" }, "/work"),
    ).toBe(path.join("/work", ".jest/state", "walk-network.json"));
  });

  it("DATA_STATE_DIRの絶対パスはそのまま使う", () => {
    expect(
      resolveWalkNetworkPath({ DATA_STATE_DIR: "/var/lib/kazaguruma" }, "/work"),
    ).toBe(path.join("/var/lib/kazaguruma", "walk-network.json"));
  });
});
