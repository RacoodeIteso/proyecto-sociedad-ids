import { describe, expect, it } from "vitest";
// .github/scripts/*.mjs are untyped ESM; the consumed surface is cast here.
import { formatSummary, summarize } from "../../../.github/scripts/unit-summary.mjs";

const allFiles = ["tests/unit/api.test.ts", "tests/unit/password.test.ts"];

interface FakeResult {
  name: string;
  status: string;
}

function report(files: FakeResult[], success = true): {
  success: boolean;
  numPassedTests: number;
  numFailedTests: number;
  testResults: FakeResult[];
} {
  return {
    success,
    numPassedTests: 4,
    numFailedTests: success ? 0 : 1,
    testResults: files,
  };
}

function result(name: string, status = "passed"): FakeResult {
  return { name: `${process.cwd()}/${name}`, status };
}

describe("unit test summary", () => {
  it("counts files that ran and lists the unaffected ones as skipped", () => {
    const summary = summarize(report([result(allFiles[0])]), allFiles);

    expect(summary.success).toBe(true);
    expect(summary.ran).toEqual([allFiles[0]]);
    expect(summary.skipped).toEqual([allFiles[1]]);
    expect(formatSummary(summary, "affected")).toContain(
      "| Test files run | 1 / 2 |",
    );
  });

  it("marks the result as failed and names the failing file", () => {
    const summary = summarize(
      report([result(allFiles[1], "failed")], false),
      allFiles,
    );

    expect(summary.success).toBe(false);
    expect(summary.failed).toEqual([allFiles[1]]);
    expect(formatSummary(summary, "affected")).toContain("❌ failed");
  });
});
