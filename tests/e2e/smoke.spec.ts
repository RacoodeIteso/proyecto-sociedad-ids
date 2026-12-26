import { expect, test } from "@playwright/test";

test.describe("public pages render without a database", () => {
  test("home/landingpage loads with a heading", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1").first()).toBeVisible();
  });

  test("login page shows the email/password form", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("textbox", { name: /correo electrónico/i })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /iniciar sesión/i }),
    ).toBeVisible();
  });

  test("blog, forum and calendar pages render their shell", async ({ page }) => {
    for (const route of ["/blog", "/forum", "/calendar"]) {
      const response = await page.goto(route);
      expect(response?.status(), route).toBe(200);
      await expect(page.locator("body")).toContainText(/\S/);
    }
  });
});

test.describe("security posture (hunt-cors / hunt-dom regressions)", () => {
  test("responses never reflect an attacker Origin with credentials", async ({
    request,
  }) => {
    const response = await request.get("/api/users/me", {
      headers: { Origin: "https://evil.example" },
    });
    const allowOrigin = response.headers()["access-control-allow-origin"];
    expect(allowOrigin).not.toBe("https://evil.example");
    expect(allowOrigin).not.toBe("*");
    expect(
      response.headers()["access-control-allow-credentials"],
    ).toBeUndefined();
  });

  test("protected API returns 401 without a session", async ({ request }) => {
    const response = await request.get("/api/users/me");
    expect(response.status()).toBe(401);
  });

  test("security headers deny framing", async ({ request }) => {
    const response = await request.get("/");
    expect(response.headers()["x-frame-options"]).toBe("DENY");
    expect(response.headers()["content-security-policy"]).toContain(
      "frame-ancestors 'none'",
    );
  });
});
