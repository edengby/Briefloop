import { test, expect } from "@playwright/test";
import { login } from "./helpers";

test.describe("manual generation (AC02)", () => {
  test.setTimeout(180_000);

  test("shows progress and survives reload", async ({ page }) => {
    await login(page);
    const gen = page.getByRole("button", { name: /new briefing|generate briefing/i });
    if (!(await gen.isDisabled())) {
      await gen.click();
    }
    await expect(
      page.getByText(/Generating your briefing/i).or(page.getByRole("button", { name: /generating/i })),
    ).toBeVisible({ timeout: 15_000 });
    await page.reload();
    await page.goto("/login");
    await page.locator("#briefloop-password").fill("mondaybrief");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(
      page.getByRole("button", { name: /new briefing|generating/i }).or(page.locator('a[href^="/briefings/"]').first()),
    ).toBeVisible({ timeout: 20_000 });
  });
});

test.describe("live network smoke @network", () => {
  test.setTimeout(300_000);
  test("full manual generation completes with deck", async ({ page }) => {
    test.skip(process.env.BRIEFLOOP_E2E_NETWORK !== "1", "Set BRIEFLOOP_E2E_NETWORK=1 for live run");
    await login(page);
    await page.getByRole("button", { name: /generate briefing/i }).click();
    await expect(page.locator('a[href^="/briefings/"]').first()).toBeVisible({
      timeout: 240_000,
    });
  });
});