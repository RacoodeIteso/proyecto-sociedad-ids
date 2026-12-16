import { afterEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "../../src/lib/api";

function jsonResponse(body, ok = true) {
  return Promise.resolve({
    ok,
    json: () => Promise.resolve(body),
  });
}

describe("apiFetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sends cookies and JSON headers, never a bearer token", async () => {
    const fetchMock = vi.fn(() => jsonResponse({ success: true }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiFetch("/api/test")).resolves.toEqual({ success: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/test",
      expect.objectContaining({
        headers: expect.objectContaining({
          "Content-Type": "application/json",
        }),
        credentials: "include",
      })
    );
    expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty(
      "Authorization"
    );
  });

  it("keeps caller headers", async () => {
    const fetchMock = vi.fn(() => jsonResponse({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await apiFetch("/api/test", { headers: { "X-Request": "1" } });

    expect(fetchMock.mock.calls[0][1].headers).toEqual({
      "Content-Type": "application/json",
      "X-Request": "1",
    });
  });

  it("returns the API error message when the response is not ok", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => jsonResponse({ message: "No autorizado" }, false))
    );

    await expect(apiFetch("/api/test")).resolves.toEqual({
      success: false,
      error: "No autorizado",
    });
  });

  it("falls back to a generic error and handles network failures", async () => {
    vi.stubGlobal("fetch", vi.fn(() => jsonResponse({}, false)));
    await expect(apiFetch("/api/test")).resolves.toEqual({
      success: false,
      error: "Error en la solicitud",
    });

    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("offline")))
    );
    await expect(apiFetch("/api/test")).resolves.toEqual({
      success: false,
      error: "offline",
    });
  });
});
