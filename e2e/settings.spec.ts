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

  test("[COMP-05] add competitor persists after refresh", async ({ page }) => {
    const name = `E2E QA ${Date.now()}`;
    await page.getByRole("button", { name: /add competitor/i }).first().click();
    await page.getByPlaceholder("Name").fill(name);
    await page.getByPlaceholder("Homepage URL").fill("https://example.com/");
    await page.getByPlaceholder("Pricing URL").fill("https://example.com/pricing");
    await page.getByRole("button", { name: /^add competitor$/i }).last().click();
    await expect(page.getByText("Competitor saved.")).toBeVisible({ timeout: 15_000 });
    await page.reload();
    await expect(page.getByTestId("settings-ready")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(name)).toBeVisible();
    const row = page.locator("li").filter({ hasText: name });
    await row.getByRole("button", { name: new RegExp(`Remove ${name}`) }).click();
    await page.getByRole("button", { name: /^remove$/i }).click();
    await expect(page.getByText("Competitor removed.")).toBeVisible({ timeout: 15_000 });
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
    const weekly = page.getByTestId("settings-weekly-enabled");
    if (!(await weekly.isChecked())) {
      await weekly.check();
      await page.getByRole("button", { name: /save schedule/i }).click();
      await page.waitForTimeout(500);
    }
    await expect(page.getByText(/next run/i).first()).toBeVisible({ timeout: 15_000 });
  });

  test("monitoring toggle is separate from weekly schedule", async ({ page }) => {
    const weekly = page.getByTestId("settings-weekly-enabled");
    const monitoring = page.getByTestId("settings-monitoring-enabled");
    await expect(weekly).toBeVisible();
    await expect(monitoring).toBeVisible();
    await weekly.uncheck();
    await monitoring.check();
    await page.getByRole("button", { name: /save schedule/i }).click();
    await expect(page.getByText("Schedule saved.")).toBeVisible({ timeout: 15_000 });
    await page.reload();
    await expect(page.getByTestId("settings-ready")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("settings-weekly-enabled")).not.toBeChecked();
    await expect(page.getByTestId("settings-monitoring-enabled")).toBeChecked();
    await weekly.check();
    await page.getByRole("button", { name: /save schedule/i }).click();
  });
});