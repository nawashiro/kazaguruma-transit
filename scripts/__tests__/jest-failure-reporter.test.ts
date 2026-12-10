/** @jest-environment node */

import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

type ReporterInstance = { onRunComplete: (...args: unknown[]) => void };

async function loadReporter(): Promise<new () => ReporterInstance> {
  const loaded = (await import("../jest-failure-reporter.mjs")) as {
    default: new () => ReporterInstance;
  };
  return loaded.default;
}

const createdRoots: string[] = [];

function reportFile(): string {
  const root = mkdtempSync(join(tmpdir(), "jest-failure-report-"));
  createdRoots.push(root);
  const target = join(root, "last-failure.json");
  process.env.JEST_FAILURE_REPORT_PATH = target;
  return target;
}

afterEach(() => {
  delete process.env.JEST_FAILURE_REPORT_PATH;
  for (const root of createdRoots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("jest-failure-reporter", () => {
  it("writes the failed suite and test names", async () => {
    const target = reportFile();
    const Reporter = await loadReporter();
    const reporter = new Reporter();

    reporter.onRunComplete({}, {
      numTotalTests: 3,
      numFailedTests: 1,
      testResults: [
        {
          testFilePath: "/repo/src/example.test.ts",
          numFailingTests: 1,
          testResults: [
            { status: "passed", fullName: "suite passes", failureMessages: [] },
            {
              status: "failed",
              fullName: "suite breaks the behaviour",
              failureMessages: ["Expected 1 to be 2"],
            },
          ],
        },
      ],
    });

    const payload = JSON.parse(readFileSync(target, "utf8")) as {
      failedTests: number;
      failedSuites: Array<{
        name: string;
        failures: Array<{ fullName: string; message: string }>;
      }>;
    };

    expect(payload.failedTests).toBe(1);
    expect(payload.failedSuites).toHaveLength(1);
    expect(payload.failedSuites[0].name).toBe("/repo/src/example.test.ts");
    expect(payload.failedSuites[0].failures).toEqual([
      { fullName: "suite breaks the behaviour", message: "Expected 1 to be 2" },
    ]);
  });

  it("truncates a long failure message", async () => {
    const target = reportFile();
    const Reporter = await loadReporter();
    const reporter = new Reporter();

    reporter.onRunComplete({}, {
      numTotalTests: 1,
      numFailedTests: 1,
      testResults: [
        {
          testFilePath: "/repo/src/example.test.ts",
          numFailingTests: 1,
          testResults: [
            {
              status: "failed",
              fullName: "long failure",
              failureMessages: ["x".repeat(2500)],
            },
          ],
        },
      ],
    });

    const payload = JSON.parse(readFileSync(target, "utf8")) as {
      failedSuites: Array<{ failures: Array<{ message: string }> }>;
    };
    expect(payload.failedSuites[0].failures[0].message).toHaveLength(2000);
  });

  it("removes the previous report when the run passes", async () => {
    const target = reportFile();
    writeFileSync(target, "{\"stale\":true}");
    const Reporter = await loadReporter();
    const reporter = new Reporter();

    reporter.onRunComplete({}, {
      numTotalTests: 2,
      numFailedTests: 0,
      testResults: [
        {
          testFilePath: "/repo/src/example.test.ts",
          numFailingTests: 0,
          testResults: [{ status: "passed", fullName: "suite", failureMessages: [] }],
        },
      ],
    });

    expect(existsSync(target)).toBe(false);
  });

  it("does not throw when the report cannot be written", async () => {
    process.env.JEST_FAILURE_REPORT_PATH = "/dev/null/blocked/last-failure.json";
    const Reporter = await loadReporter();
    const reporter = new Reporter();

    expect(() =>
      reporter.onRunComplete({}, {
        numTotalTests: 1,
        numFailedTests: 1,
        testResults: [
          {
            testFilePath: "/repo/src/example.test.ts",
            numFailingTests: 1,
            testResults: [{ status: "failed", fullName: "suite", failureMessages: [] }],
          },
        ],
      }),
    ).not.toThrow();
  });
});
