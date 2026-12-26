import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../../../src/utils/password";

describe("password", () => {
  it("verifies the original password only", () => {
    const stored = hashPassword("Password123!");

    expect(verifyPassword("Password123!", stored)).toBe(true);
    expect(verifyPassword("password123!", stored)).toBe(false);
  });

  it("uses a fresh salt per hash", () => {
    expect(hashPassword("same")).not.toBe(hashPassword("same"));
  });

  it("rejects missing or malformed hashes", () => {
    expect(verifyPassword("x", null)).toBe(false);
    expect(verifyPassword("x", "bcrypt$abc")).toBe(false);
    expect(verifyPassword("x", "scrypt$zz$zz")).toBe(false);
  });
});
