import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const MAX_MESSAGE_LENGTH = 2000;

const reportPath = () =>
  process.env.JEST_FAILURE_REPORT_PATH === undefined
    ? path.join(process.cwd(), ".jest", "last-failure.json")
    : path.resolve(process.env.JEST_FAILURE_REPORT_PATH);

export default class JestFailureReporter {
  onRunComplete(_contexts, results) {
    const target = reportPath();
    try {
      const failedSuites = (results.testResults ?? []).filter(
        (suite) => (suite.numFailingTests ?? 0) > 0,
      );

      if (failedSuites.length === 0 && (results.numFailedTests ?? 0) === 0) {
        rmSync(target, { force: true });
        return;
      }

      const payload = {
        runAt: new Date().toISOString(),
        totalTests: results.numTotalTests,
        failedTests: results.numFailedTests,
        failedSuites: failedSuites.map((suite) => ({
          name: suite.testFilePath,
          failures: (suite.testResults ?? [])
            .filter((test) => test.status === "failed")
            .map((test) => ({
              fullName: test.fullName,
              message: String((test.failureMessages ?? []).join("\n")).slice(
                0,
                MAX_MESSAGE_LENGTH,
              ),
            })),
        })),
      };

      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, JSON.stringify(payload, null, 2));
    } catch (error) {
      process.stderr.write(
        `jest-failure-reporter: ${error instanceof Error ? error.message : String(error)}\n`,
      );
    }
  }
}
