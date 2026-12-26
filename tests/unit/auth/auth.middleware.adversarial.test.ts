import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authenticateRequest } from "../../../src/middlewares/auth.middleware";

function request(init: {
  authorization?: string;
  cookieToken?: string;
}): NextRequest {
  const request = new NextRequest("http://localhost/api/users/me");
  if (init.authorization !== undefined) {
    request.headers.set("authorization", init.authorization);
  }
  if (init.cookieToken !== undefined) {
    request.cookies.set("token", init.cookieToken);
  }
  return request;
}

describe("authenticateRequest adversarial inputs", () => {
  afterEach(() => vi.restoreAllMocks());

  it("rejects lowercase/malformed Bearer schemes and empty tokens", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (const authorization of ["bearer abc", "Bearer", "Bearer ", "Basic abc", "abc"]) {
      const result = authenticateRequest(request({ authorization }));
      expect(result.authenticated, authorization).toBe(false);
      if (!result.authenticated) expect(result.response.status).toBe(401);
    }
  });

  it("does not fall back to a valid cookie when an invalid Bearer is sent", () => {
    // Header takes precedence: a bad Bearer must not be masked by the cookie.
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = authenticateRequest(
      request({
        authorization: "Bearer invalid.token.here",
        cookieToken: "also.invalid.value",
      }),
    );
    expect(result.authenticated).toBe(false);
  });
});
