import { afterEach, describe, expect, it, vi } from "vitest";
// src/lib/api.js is untyped JS; the test doubles `fetch` globally.
import { apiFetch } from "../../../src/lib/api";

type FetchCall = [string, RequestInit];

function jsonResponse(body: unknown, ok = true): Promise<Response> {
  return Promise.resolve({
    ok,
    json: () => Promise.resolve(body),
  } as Response);
}

const fetchCalls: FetchCall[] = [];

function stubFetch(impl: () => Promise<Response>): void {
  fetchCalls.length = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn((url: unknown, init?: RequestInit) => {
      fetchCalls.push([String(url), init ?? {}]);
      return impl();
    }),
  );
}

describe("apiFetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sends cookies and JSON headers, never a bearer token", async () => {
    stubFetch(() => jsonResponse({ success: true }));

    await expect(apiFetch("/api/test")).resolves.toEqual({ success: true });
    const [url, init] = fetchCalls[0];
    expect(url).toBe("/api/test");
    expect(init.credentials).toBe("include");
    expect(init.headers).toMatchObject({ "Content-Type": "application/json" });
    expect(init.headers).not.toHaveProperty("Authorization");
  });

  it("keeps caller headers", async () => {
    stubFetch(() => jsonResponse({ ok: true }));

    await apiFetch("/api/test", { headers: { "X-Request": "1" } });

    expect(fetchCalls[0][1].headers).toEqual({
      "Content-Type": "application/json",
      "X-Request": "1",
    });
  });

  it("returns the API error message when the response is not ok", async () => {
    stubFetch(() => jsonResponse({ message: "No autorizado" }, false));

    await expect(apiFetch("/api/test")).resolves.toEqual({
      success: false,
      error: "No autorizado",
    });
  });

  it("falls back to a generic error and handles network failures", async () => {
    stubFetch(() => jsonResponse({}, false));
    await expect(apiFetch("/api/test")).resolves.toEqual({
      success: false,
      error: "Error en la solicitud",
    });

    vi.spyOn(console, "log").mockImplementation(() => {});
    stubFetch(() => Promise.reject(new Error("offline")));
    await expect(apiFetch("/api/test")).resolves.toEqual({
      success: false,
      error: "offline",
    });
  });
});
