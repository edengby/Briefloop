import { test, expect } from "@playwright/test";
import { login } from "./helpers";
import { loadE2eIds } from "./fixture-ids";

test.describe("T03/T04/T08 evidence states", () => {
  test("T03 stale pricing shows original date label (no false current claim)", async ({ page }) => {
    const ids = loadE2eIds();
    await login(page);
    await page.goto(`/briefings/${ids.stalePresentation}`);
    await page.getByRole("button", { name: /Slide 7:.*Bolt.*Pricing/i }).click();
    await expect(page.getByText(/Bolt — pricing/i)).toBeVisible();
    await expect(page.getByText(/Stale fallback from 2026-12-01/i)).toBeVisible();
  });

  test("T04 unavailable source shows unavailable placeholder", async ({ page }) => {
    const ids = loadE2eIds();
    await login(page);
    await page.goto(`/briefings/${ids.manualPresentation}`);
    await page.getByRole("button", { name: /Slide 5:.*Replit.*Pricing/i }).click();
    await expect(page.getByText(/Replit — pricing/i)).toBeVisible();
    await expect(page.getByText(/Source unavailable — no verified fallback/i)).toBeVisible();
  });

  test("missing baseline summary text on first-run fixture", async ({ page }) => {
    const ids = loadE2eIds();
    await login(page);
    await page.goto(`/briefings/${ids.manualPresentation}`);
    await expect(page.getByText(/loading presentation/i)).toBeHidden({ timeout: 15_000 });
    await page.getByRole("button", { name: /slide 1:/i }).click();
    await expect(page.getByText(/no weekly baseline yet/i)).toBeVisible();
  });
});