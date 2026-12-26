import jwt from "jsonwebtoken";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UserType } from "../../../src/types/enums";
import { verifyToken } from "../../../src/utils/jwt_generator";

const adminPayload = {
  id: "attacker",
  email: "attacker@evil.com",
  name: "Attacker",
  role: UserType.ADMINISTRATOR,
};
const secret = (): string => process.env.SECRET as string;

function b64url(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function rawToken(header: unknown, payload: unknown, signature = ""): string {
  return `${b64url(header)}.${b64url(payload)}.${signature}`;
}

describe("JWT forgery attempts (must all be rejected)", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("rejects alg:none admin forgeries (including case variants)", () => {
    for (const alg of ["none", "None", "NONE", "nOnE"]) {
      expect(verifyToken(rawToken({ alg, typ: "JWT" }, adminPayload)), alg)
        .toBeNull();
    }
  });

  it("rejects a tampered payload re-signed with a wrong secret", () => {
    for (const wrong of ["wrong-secret", "secret", "test-secret2"]) {
      const forged = jwt.sign(adminPayload, wrong, { algorithm: "HS256" });
      expect(verifyToken(forged), wrong).toBeNull();
    }
    // Empty-secret forgery (kid -> /dev/null style): raw token, empty signature.
    const emptySecret = rawToken(
      { alg: "HS256", typ: "JWT" },
      adminPayload,
      Buffer.from("").toString("base64url"),
    );
    expect(verifyToken(emptySecret)).toBeNull();
  });

  it("rejects an expired token signed with the real secret", () => {
    const expired = jwt.sign(
      { ...adminPayload, exp: Math.floor(Date.now() / 1000) - 3600 },
      secret(),
      { algorithm: "HS256" },
    );
    expect(verifyToken(expired)).toBeNull();
  });

  it("rejects HS384, kid traversal, and jku/jwk header injection", () => {
    const hs384 = jwt.sign(adminPayload, secret(), { algorithm: "HS384" });
    const kidTraversal = rawToken(
      { alg: "HS256", typ: "JWT", kid: "../../dev/null" },
      adminPayload,
      Buffer.from("").toString("base64url"),
    );
    const evilSig = jwt.sign(adminPayload, "evil", {
      algorithm: "HS256",
    }).split(".")[2];
    const jku = rawToken(
      { alg: "HS256", typ: "JWT", jku: "https://evil.example/jwks.json" },
      adminPayload,
      evilSig,
    );
    const jwk = rawToken(
      {
        alg: "HS256",
        typ: "JWT",
        jwk: { kty: "oct", k: b64url("evil") },
      },
      adminPayload,
      evilSig,
    );

    expect(verifyToken(hs384)).toBeNull();
    expect(verifyToken(kidTraversal)).toBeNull();
    expect(verifyToken(jku)).toBeNull();
    expect(verifyToken(jwk)).toBeNull();
  });

  it("rejects structurally broken tokens without throwing", () => {
    const broken = [
      "",
      ".",
      "..",
      "a.b",
      "a.b.c.d",
      `${"x".repeat(10_000)}.b.c`,
      "Bearer",
      "Bearer ",
      `Bearer  ${"a".repeat(50)}`,
      "\u0000.\u0000.\u0000",
    ];
    for (const token of broken) {
      expect(() => verifyToken(token)).not.toThrow();
      expect(verifyToken(token), token.slice(0, 20)).toBeNull();
    }
    expect(verifyToken(undefined as never)).toBeNull();
  });
});
