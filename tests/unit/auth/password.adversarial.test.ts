import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../../../src/utils/password";

describe("password adversarial inputs", () => {
  it("rejects truncated, tampered and extra-segment hashes without throwing", () => {
    const stored = hashPassword("CorrectHorse1!");
    const [scheme, salt, hash] = stored.split("$");
    const tamperedHash = `${hash.slice(0, -2)}ff`;
    const candidates = [
      "",
      "scrypt",
      "scrypt$$",
      `${scheme}$${salt}$${tamperedHash}`,
      `${scheme}$${salt}$${hash}$extra`,
      `${scheme}$zz$${hash}`,
      stored.toUpperCase(),
    ];
    for (const candidate of candidates) {
      expect(() => verifyPassword("CorrectHorse1!", candidate)).not.toThrow();
      expect(verifyPassword("CorrectHorse1!", candidate), candidate.slice(0, 24))
        .toBe(false);
    }
    expect(verifyPassword("CorrectHorse1!", undefined)).toBe(false);
  });

  it("round-trips unicode and long passwords, rejects near-misses", () => {
    const password = `ClaveSegura💥${"x".repeat(200)}`;
    const stored = hashPassword(password);
    expect(verifyPassword(password, stored)).toBe(true);
    expect(verifyPassword(`${password} `, stored)).toBe(false);
    expect(verifyPassword(password.toLowerCase(), stored)).toBe(false);
  });
});
