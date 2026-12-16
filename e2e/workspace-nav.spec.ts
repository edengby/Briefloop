import { test, expect } from "@playwright/test";
import { login } from "./helpers";
import { loadE2eIds } from "./fixture-ids";

test.describe("workspace navigation", () => {
  test("home redirects to a briefing when fixtures exist", async ({ page }) => {
    await login(page);
    await page.goto("/");
    await expect(page).toHaveURL(/\/briefings\//);
  });

  test("evidence drawer closes with Escape", async ({ page }) => {
    const ids = loadE2eIds();
    await login(page);
    await page.goto(`/briefings/${ids.manualPresentation}`);
    await page.getByRole("button", { name: /Slide 5:.*Pricing/i }).click();
    await page.getByRole("button", { name: /view evidence/i }).first().click();
    await expect(page.getByRole("dialog", { name: /evidence/i })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: /evidence/i })).toHaveCount(0);
  });

  test("delete confirmation dialog for manual briefing", async ({ page }) => {
    const ids = loadE2eIds();
    await login(page);
    await page.goto(`/briefings/${ids.manualPresentation}`);
    const row = page.locator("li").filter({
      has: page.locator(`a[href="/briefings/${ids.manualPresentation}"]`),
    });
    await row.getByRole("button", { name: /presentation actions/i }).click();
    await page.getByRole("button", { name: /^delete$/i }).click();
    await expect(page.getByRole("alertdialog", { name: /delete briefing/i })).toBeVisible();
    await page.getByRole("button", { name: /^cancel$/i }).click();
  });
});