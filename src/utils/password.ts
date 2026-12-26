import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const SCHEME = "scrypt";
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

export function hashPassword(password: string): string {
  const salt = randomBytes(SALT_LENGTH);
  const hash = scryptSync(password, salt, KEY_LENGTH);

  return `${SCHEME}$${salt.toString("hex")}$${hash.toString("hex")}`;
}

/**
 * Verifies a password against a stored "scrypt$salt$hash" value.
 * Returns false for missing or malformed hashes instead of throwing.
 */
export function verifyPassword(
  password: string,
  stored: string | null | undefined
): boolean {
  if (!stored) return false;

  const parts = stored.split("$");
  if (parts.length !== 3) return false;
  const [scheme, saltHex, hashHex] = parts;
  if (scheme !== SCHEME || !saltHex || !hashHex) return false;

  const expected = Buffer.from(hashHex, "hex");
  if (expected.length !== KEY_LENGTH) return false;

  const actual = scryptSync(
    password,
    Buffer.from(saltHex, "hex"),
    KEY_LENGTH
  );

  return timingSafeEqual(actual, expected);
}
