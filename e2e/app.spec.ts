import { test, expect } from "@playwright/test";

test.describe("Briefloop docker app", () => {
  test("login and see dashboard", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/password/i).fill("mondaybrief");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page.getByRole("button", { name: /generate briefing/i })).toBeVisible();
  });

  test("unauthenticated API returns 401", async ({ request }) => {
    const res = await request.get("/api/presentations");
    expect(res.status()).toBe(401);
  });

  test("settings competitors visible", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/password/i).fill("mondaybrief");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page.getByRole("button", { name: /generate briefing/i })).toBeVisible({
      timeout: 15_000,
    });
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Competitors" })).toBeVisible();
    await expect(page.locator("text=Lovable").first()).toBeVisible({ timeout: 15_000 });
  });
});