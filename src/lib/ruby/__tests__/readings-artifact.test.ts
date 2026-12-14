import { execFileSync } from "node:child_process";
import path from "node:path";

describe("読み辞書の生成物", () => {
  it("作業ツリーの生成物が再生成の結果と一致する", () => {
    expect(() =>
      execFileSync(
        path.join(process.cwd(), "node_modules/.bin/tsx"),
        ["scripts/generate-ruby-readings.ts", "--check"],
        { cwd: process.cwd(), stdio: "pipe" },
      ),
    ).not.toThrow();
  });
});
