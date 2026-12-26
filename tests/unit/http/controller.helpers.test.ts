import { afterEach, describe, expect, it, vi } from "vitest";
import {
  badRequest,
  databaseError,
  notFound,
  readBody,
} from "../../../src/controllers/controller.helpers";
import { ApiError, handleApiError } from "../../../src/middlewares/error.middleware";

describe("controller helpers", () => {
  it("builds 400/404 responses with the { success: false, message } shape", async () => {
    expect(badRequest("bad").status).toBe(400);
    await expect(badRequest("bad").json()).resolves.toEqual({
      success: false,
      message: "bad",
    });
    expect(notFound("gone").status).toBe(404);
  });

  it("exposes database error details with 500", async () => {
    const response = databaseError({ message: "boom", code: "42P01" }, "fallback");
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({
      success: false,
      message: "fallback",
      details: "boom",
      code: "42P01",
    });
  });

  it("readBody parses JSON and returns null on malformed bodies", async () => {
    const good = new Request("http://localhost/api", {
      method: "POST",
      body: JSON.stringify({ a: 1 }),
      headers: { "content-type": "application/json" },
    });
    await expect(readBody<{ a: number }>(good)).resolves.toEqual({ a: 1 });

    const bad = new Request("http://localhost/api", {
      method: "POST",
      body: "{not json",
      headers: { "content-type": "application/json" },
    });
    await expect(readBody(bad)).resolves.toBeNull();
  });
});

describe("handleApiError", () => {
  afterEach(() => vi.restoreAllMocks());

  it("maps ApiError to its statusCode and details", async () => {
    const response = handleApiError(new ApiError("Nope", 422, { field: "email" }));
    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toMatchObject({
      error: "ApiError",
      message: "Nope",
      details: { field: "email" },
    });
  });

  it("hides unexpected errors behind a generic 500", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const response = handleApiError(new Error("secret internals"));
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Internal Server Error",
      message: "Ocurrió un error inesperado en el servidor.",
    });
  });
});
