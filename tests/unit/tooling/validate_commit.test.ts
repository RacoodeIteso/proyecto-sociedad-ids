import { describe, expect, it } from "vitest";
// .github/scripts/*.mjs are untyped ESM.
import { validateMessage } from "../../../.github/scripts/validate-commit.mjs";

describe("commit convention", () => {
  it("accepts the documented format", () => {
    const message = [
      "FIX: keep the calendar inside the viewport",
      "",
      "- Clamp the modal height",
      "- Add a regression test",
      "",
      "Issue: #42",
    ].join("\n");

    expect(validateMessage(message)).toEqual([]);
  });

  it("accepts a title without body or issue", () => {
    expect(validateMessage("FEAT: add the forum composer")).toEqual([]);
  });

  it("rejects lowercase types and long titles", () => {
    const longTitle = `fix: ${"a".repeat(90)}`;

    expect(validateMessage(longTitle).length).toBe(2);
  });

  it("rejects a missing blank line and an empty issue reference", () => {
    const errors = validateMessage(
      "FIX: close the modal\n- Missing blank line\nIssue: ",
    );

    expect(errors).toHaveLength(2);
  });

  it("rejects an issue line without a reference", () => {
    expect(validateMessage("CHORE: bump biome\n\nIssue: pending").length).toBe(1);
  });
});
