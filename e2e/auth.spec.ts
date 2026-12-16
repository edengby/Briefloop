import { test, expect } from "@playwright/test";
import { login, ORIGIN } from "./helpers";

test.describe("authentication (AC01)", () => {
  test("successful login", async ({ page }) => {
    await login(page);
  });

  test("unsuccessful login", async ({ page }) => {
    await page.goto("/login");
    await page.locator("#briefloop-password").fill("wrong-password");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
  });

  test("logout clears session", async ({ page }) => {
    await login(page);
    const logout = await page.request.post("/api/auth/logout", { headers: { Origin: ORIGIN } });
    expect(logout.ok()).toBeTruthy();
    const res = await page.request.get("/api/presentations");
    expect(res.status()).toBe(401);
  });
});