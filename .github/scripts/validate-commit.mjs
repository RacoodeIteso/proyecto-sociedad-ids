#!/usr/bin/env node
// Validates commit messages against the project convention:
//
//   FIX: title under eighty characters
//
//   - Change one
//   - Change two
//
//   Issue: #123
//
// The issue line is optional; when present it must reference an issue or PR.

import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const TYPES = [
  "FEAT",
  "FIX",
  "CHORE",
  "REFACTOR",
  "DOCS",
  "TEST",
  "STYLE",
  "PERF",
  "BUILD",
  "CI",
  "REVERT",
];

const TITLE_LIMIT = 80;
const TITLE_PATTERN = new RegExp(`^(${TYPES.join("|")}): \\S`);
const ISSUE_PATTERN = /^Issue:\s+(#\d+|https?:\/\/\S+)$/;
// Absolute path: Sonar flags PATH-based lookups in CI scripts.
const GIT = "/usr/bin/git";

function validateTitle(title) {
  const errors = [];

  if (!TITLE_PATTERN.test(title)) {
    errors.push(
      `"${title}" must start with "TYPE: title", where TYPE is one of ${TYPES.join(", ")}`
    );
  }

  if (title.length >= TITLE_LIMIT) {
    errors.push(
      `the title is ${title.length} characters long; keep it under ${TITLE_LIMIT}`
    );
  }

  return errors;
}

export function validateMessage(message) {
  const lines = message.replace(/\r\n/g, "\n").trimEnd().split("\n");
  const title = lines[0] ?? "";
  const errors = validateTitle(title).map((error) => `${title || "<empty>"}: ${error}`);
  const body = lines.slice(1);

  if (body.length > 0 && body[0].trim() !== "") {
    errors.push("add a blank line between the title and the body");
  }

  for (const line of body) {
    if (line.startsWith("Issue:") && !ISSUE_PATTERN.test(line.trim())) {
      errors.push(
        `"${line.trim()}" must reference an issue, for example "Issue: #123" or a URL`
      );
    }
  }

  return errors;
}

function commitMessages(base, head) {
  if (!base || !head) return [];

  const shas = execFileSync(GIT, ["rev-list", "--no-merges", `${base}..${head}`], {
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);

  return shas.map((sha) =>
    execFileSync(GIT, ["log", "-1", "--format=%B", sha], { encoding: "utf8" })
  );
}

function main() {
  const errors = [];
  const { PR_TITLE, BASE_SHA, HEAD_SHA, PUSH_MESSAGE } = process.env;

  if (PR_TITLE) {
    errors.push(...validateTitle(PR_TITLE).map((error) => `PR title: ${error}`));
  }

  const messages = BASE_SHA && HEAD_SHA
    ? commitMessages(BASE_SHA, HEAD_SHA)
    : PUSH_MESSAGE
      ? [PUSH_MESSAGE]
      : [];

  for (const message of messages) {
    errors.push(...validateMessage(message));
  }

  if (errors.length > 0) {
    console.error("Commit convention check failed:\n");
    for (const error of errors) console.error(`  - ${error}`);
    console.error(
      `\nExpected format:\n\nFIX: A short title\n\n- What changed\n\nIssue: #123`
    );
    process.exit(1);
  }

  console.log(`Commit convention check passed (${messages.length} commit(s)).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
