import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config";

interface HeaderEntry {
  key: string;
  value: string;
}

// Regression guard for the hunt-cors / hunt-dom checks: the app must never
// emit credentialed CORS reflections, and framing must stay denied.
describe("security headers (CORS/DOM regression)", () => {
  it("sets framing/CSP protections and no CORS headers at all", async () => {
    const rules = await nextConfig.headers?.();
    const headers = (rules ?? []).flatMap(
      (rule: { headers: HeaderEntry[] }) => rule.headers,
    );
    const byKey = new Map(headers.map((h: HeaderEntry) => [h.key, h.value]));

    expect(byKey.get("X-Frame-Options")).toBe("DENY");
    expect(byKey.get("Content-Security-Policy")).toContain(
      "frame-ancestors 'none'",
    );
    expect(byKey.get("Content-Security-Policy")).toContain("object-src 'none'");
    expect(byKey.get("Content-Security-Policy")).toContain("base-uri 'self'");

    const corsKeys = headers
      .map((h: HeaderEntry) => h.key)
      .filter((key: string) => key.toLowerCase().startsWith("access-control"));
    expect(corsKeys).toEqual([]);
  });
});
