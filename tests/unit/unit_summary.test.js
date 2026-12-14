import { describe, expect, it } from "vitest";
import {
  formatSummary,
  summarize,
} from "../../.github/scripts/unit-summary.mjs";

const allFiles = ["tests/unit/api.test.js", "tests/unit/password.test.ts"];

function report(files, success = true) {
  return { success, numPassedTests: 4, numFailedTests: success ? 0 : 1, testResults: files };
}

function result(name, status = "passed") {
  return { name: `${process.cwd()}/${name}`, status };
}

describe("unit test summary", () => {
  it("counts files that ran and lists the unaffected ones as skipped", () => {
    const summary = summarize(report([result(allFiles[0])]), allFiles);

    expect(summary.success).toBe(true);
    expect(summary.ran).toEqual([allFiles[0]]);
    expect(summary.skipped).toEqual([allFiles[1]]);
    expect(formatSummary(summary, "affected")).toContain("| Test files run | 1 / 2 |");
  });

  it("marks the result as failed and names the failing file", () => {
    const summary = summarize(
      report([result(allFiles[1], "failed")], false),
      allFiles
    );

    expect(summary.success).toBe(false);
    expect(summary.failed).toEqual([allFiles[1]]);
    expect(formatSummary(summary, "affected")).toContain("❌ failed");
  });
});
