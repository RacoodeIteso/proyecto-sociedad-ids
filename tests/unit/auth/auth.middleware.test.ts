import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  authenticateRequest,
  isAdministratorRole,
  requireAdministrator,
} from "../../../src/middlewares/auth.middleware";
import { UserType } from "../../../src/types/enums";
import { generateJWT } from "../../../src/utils/jwt_generator";

const user = {
  id: "u1",
  email: "user@example.com",
  name: "Test User",
  role: UserType.REGULAR_USER,
};

function requestWith(token?: string, viaCookie = false): NextRequest {
  const request = new NextRequest("http://localhost/api/test");
  if (token && viaCookie) {
    request.cookies.set("token", token);
  } else if (token) {
    request.headers.set("authorization", `Bearer ${token}`);
  }
  return request;
}

describe("authenticateRequest", () => {
  afterEach(() => vi.restoreAllMocks());

  it("returns 401 without a token", async () => {
    const result = authenticateRequest(requestWith());
    expect(result.authenticated).toBe(false);
    if (!result.authenticated) {
      expect(result.response.status).toBe(401);
      await expect(result.response.json()).resolves.toMatchObject({
        error: "Unauthorized",
      });
    }
  });

  it("returns 401 with an invalid token", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = authenticateRequest(requestWith("not-a-jwt"));
    expect(result.authenticated).toBe(false);
    if (!result.authenticated) expect(result.response.status).toBe(401);
  });

  it("accepts a valid Bearer token and a valid cookie token", () => {
    const token = generateJWT(user);

    expect(authenticateRequest(requestWith(token))).toMatchObject({
      authenticated: true,
      user,
    });
    expect(authenticateRequest(requestWith(token, true))).toMatchObject({
      authenticated: true,
      user,
    });
  });
});

describe("requireAdministrator", () => {
  it("returns 403 for a regular user", async () => {
    const result = requireAdministrator(
      requestWith(generateJWT(user)),
    );
    expect(result.authenticated).toBe(false);
    if (!result.authenticated) {
      expect(result.response.status).toBe(403);
      await expect(result.response.json()).resolves.toMatchObject({
        error: "Forbidden",
      });
    }
  });

  it("accepts an administrator and propagates 401 when unauthenticated", () => {
    expect(
      requireAdministrator(
        requestWith(
          generateJWT({ ...user, role: UserType.ADMINISTRATOR }),
        ),
      ),
    ).toMatchObject({ authenticated: true });

    const anonymous = requireAdministrator(requestWith());
    expect(anonymous.authenticated).toBe(false);
    if (!anonymous.authenticated) {
      expect(anonymous.response.status).toBe(401);
    }
  });

  it("identifies only ADMINISTRATOR as administrator", () => {
    expect(isAdministratorRole(UserType.ADMINISTRATOR)).toBe(true);
    expect(isAdministratorRole(UserType.REGULAR_USER)).toBe(false);
  });
});
