/** @jest-environment node */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

import { WALK_NETWORK_PATH } from "../src/lib/transit/walk-network";
import { resolveGeocodeIndexPath } from "../src/lib/location/geocode-index-path";

const projectRoot = path.resolve(__dirname, "..");

function trackedFiles(): string[] {
  return execFileSync("git", ["ls-files"], { cwd: projectRoot, encoding: "utf8" })
    .split("\n")
    .filter((line) => line.length > 0);
}

describe("OSM由来の生成物を追跡しない", () => {
  it("徒歩ネットワークと地点索引はGitの管理下にない", () => {
    const files = trackedFiles();

    expect(files).not.toContain(path.join("data", "walk-network.json"));
    expect(files).not.toContain(path.join("data", "geocode-index.json"));
  });

  it("生成物の置き場所を除外している", () => {
    expect(readFileSync(path.join(projectRoot, ".gitignore"), "utf8")).toMatch(
      /^\/data\/state\/$/mu,
    );
    expect(
      readFileSync(path.join(projectRoot, ".dockerignore"), "utf8"),
    ).toMatch(/^data\/state$/mu);
  });

  it("実行時はdata/stateの生成物を読む", () => {
    expect(WALK_NETWORK_PATH).toBe(path.join("data", "state", "walk-network.json"));
    expect(resolveGeocodeIndexPath({}, "/work")).toBe(
      path.join("/work", "data", "state", "geocode-index.json"),
    );
  });
});
