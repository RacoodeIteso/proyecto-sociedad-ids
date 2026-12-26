import { afterEach, describe, expect, it, vi } from "vitest";
import { UserType } from "../../../src/types/enums";
import {
  extractToken,
  generateJWT,
  verifyToken,
} from "../../../src/utils/jwt_generator";

const payload = {
  id: 7,
  email: "user@example.com",
  name: "Test User",
  role: UserType.REGULAR_USER,
};

describe("jwt_generator", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("signs and verifies a complete payload", () => {
    const token = generateJWT(payload);

    expect(typeof token).toBe("string");
    expect(verifyToken(token)).toMatchObject(payload);
  });

  it("accepts a Bearer prefixed token", () => {
    const token = generateJWT(payload);

    expect(verifyToken(`Bearer ${token}`)).toMatchObject(payload);
  });

  it("rejects missing, malformed and incomplete tokens", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(verifyToken(null)).toBeNull();
    expect(verifyToken("not-a-jwt")).toBeNull();
    expect(
      verifyToken(generateJWT({ id: 1, email: "a@b.c", name: "No role" }))
    ).toBeNull();
  });

  it("extracts the token from header, query or cookie", () => {
    expect(
      extractToken({ headers: { authorization: "Bearer abc" } })
    ).toBe("abc");
    expect(extractToken({ query: { token: "query-token" } })).toBe(
      "query-token"
    );
    expect(extractToken({ cookies: { token: "cookie-token" } })).toBe(
      "cookie-token"
    );
    expect(extractToken({})).toBeNull();
  });
});
