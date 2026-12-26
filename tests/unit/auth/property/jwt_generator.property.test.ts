import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { UserType } from "../../../../src/types/enums";
import {
  extractToken,
  generateJWT,
  verifyToken,
} from "../../../../src/utils/jwt_generator";

const payloadArbitrary = fc.record({
  id: fc.oneof(
    fc.integer({ min: 1, max: Number.MAX_SAFE_INTEGER }),
    fc.string({ minLength: 1 })
  ),
  email: fc.string({ minLength: 1 }),
  name: fc.string({ minLength: 1 }),
  role: fc.constantFrom(...Object.values(UserType)),
});

const options = { numRuns: 25 };

describe("jwt_generator properties", () => {
  it("round-trips any valid payload through sign and verify", () => {
    fc.assert(
      fc.property(payloadArbitrary, (payload) => {
        const token = generateJWT(payload);

        expect(verifyToken(token)).toMatchObject(payload);
      }),
      options
    );
  });

  it("never throws while verifying arbitrary input", () => {
    fc.assert(
      fc.property(fc.string(), (candidate) => {
        expect(() => verifyToken(candidate)).not.toThrow();
      }),
      options
    );
  });

  it("extracts any bearer token verbatim", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1 }), (token) => {
        expect(
          extractToken({ headers: { authorization: `Bearer ${token}` } })
        ).toBe(token);
      }),
      options
    );
  });

  it("prefers the authorization header over query and cookie", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1 }),
        fc.string({ minLength: 1 }),
        fc.string({ minLength: 1 }),
        (headerToken, queryToken, cookieToken) => {
          expect(
            extractToken({
              headers: { authorization: `Bearer ${headerToken}` },
              query: { token: queryToken },
              cookies: { token: cookieToken },
            })
          ).toBe(headerToken);
        }
      ),
      options
    );
  });
});
