/** @jest-environment node */

import { testStateEnvironment, TEST_STATE_DIR } from "../global-setup";

describe("testStateEnvironment", () => {
  it("テストの生成物は.jest/stateへ置く", () => {
    expect(TEST_STATE_DIR).toBe(".jest/state");
    expect(
      testStateEnvironment({ PATH: "/bin" } as unknown as NodeJS.ProcessEnv),
    ).toMatchObject({
      PATH: "/bin",
      DATA_STATE_DIR: ".jest/state",
    });
  });

  it("呼び出し元の環境を書き換えずに、指定を上書きする", () => {
    const source = {
      DATA_STATE_DIR: "data/state",
    } as unknown as NodeJS.ProcessEnv;

    expect(testStateEnvironment(source).DATA_STATE_DIR).toBe(".jest/state");
    expect(source.DATA_STATE_DIR).toBe("data/state");
  });
});
