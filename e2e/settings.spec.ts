import { test, expect } from "@playwright/test";
import { login, ORIGIN } from "./helpers";

test.describe("settings (AC08)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("settings-ready")).toBeVisible({ timeout: 15_000 });
  });

  test("default competitors visible", async ({ page }) => {
    await expect(page.getByTestId("settings-ready")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Competitors" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Lovable", { exact: false }).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Bolt", { exact: false }).first()).toBeVisible();
  });

  test("invalid competitor URL shows error", async ({ page }) => {
    await page.getByRole("button", { name: /add competitor/i }).first().click();
    await page.getByPlaceholder("Name").fill("Bad Site");
    await page.getByPlaceholder("Homepage URL").fill("https://127.0.0.1/");
    await page.getByPlaceholder("Pricing URL").fill("https://127.0.0.1/pricing");
    await page.getByRole("button", { name: /add competitor/i }).last().click();
    await expect(page.getByText(/private|loopback|blocked|invalid|save failed/i)).toBeVisible({
      timeout: 15_000,
    });
  });

  test("schedule section shows next run when enabled", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "Schedule" })).toBeVisible();
    const enabled = page.getByRole("checkbox");
    if (!(await enabled.isChecked())) {
      await enabled.check();
      await page.getByRole("button", { name: /save schedule/i }).click();
      await page.waitForTimeout(500);
    }
    await expect(page.getByText(/next run/i)).toBeVisible({ timeout: 15_000 });
  });
});