#!/usr/bin/env node
// Writes the unit-test summary to the GitHub step summary: which test files ran,
// whether they passed, and which were skipped because no change affects them.

import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";

const TEST_DIR = "tests/unit";
const TEST_FILE = /\.test\.(js|ts)$/;
const SKIPPED_LIMIT = 20;

export function listTestFiles(dir = TEST_DIR) {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return listTestFiles(path);
      return TEST_FILE.test(entry.name) ? [path] : [];
    })
    .sort();
}

export function summarize(report, allFiles) {
  const results = report?.testResults ?? [];
  const name = (file) => relative(process.cwd(), file.name);
  const ran = results.map(name).sort();
  const ranSet = new Set(ran);

  return {
    missing: report === null,
    success: report?.success !== false,
    ran,
    failed: results.filter((file) => file.status === "failed").map(name),
    skipped: allFiles.filter((file) => !ranSet.has(file)),
    tests: {
      passed: report?.numPassedTests ?? 0,
      failed: report?.numFailedTests ?? 0,
    },
  };
}

export function formatSummary(summary, scope) {
  const total = summary.ran.length + summary.skipped.length;
  const lines = [
    "## Unit tests",
    "",
    `**Scope:** ${scope}`,
    `**Result:** ${summary.success ? "✅ passed" : "❌ failed"}`,
    "",
    "| Metric | Count |",
    "| --- | --- |",
    `| Test files run | ${summary.ran.length} / ${total} |`,
    `| Tests passed | ${summary.tests.passed} |`,
    `| Tests failed | ${summary.tests.failed} |`,
    `| Test files skipped (not affected by the change) | ${summary.skipped.length} |`,
  ];

  if (summary.missing) {
    lines.push("", "_No report was written, so no test file is affected by the change._");
  }

  if (summary.failed.length > 0) {
    lines.push("", "**Failed test files**", "");
    for (const file of summary.failed) lines.push(`- \`${file}\``);
  }

  if (summary.skipped.length > 0) {
    lines.push("", "<details><summary>Skipped test files</summary>", "");
    for (const file of summary.skipped.slice(0, SKIPPED_LIMIT)) lines.push(`- \`${file}\``);
    if (summary.skipped.length > SKIPPED_LIMIT) {
      lines.push(`- …and ${summary.skipped.length - SKIPPED_LIMIT} more`);
    }
    lines.push("", "</details>");
  }

  return lines.join("\n");
}

function main() {
  // Fixed path: the report is always written next to the test run.
  const reportPath = "reports/vitest.json";
  const report = existsSync(reportPath)
    ? JSON.parse(readFileSync(reportPath, "utf8"))
    : null;
  const markdown = formatSummary(
    summarize(report, listTestFiles()),
    process.env.TEST_SCOPE ?? "all unit tests"
  );

  console.log(markdown);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
