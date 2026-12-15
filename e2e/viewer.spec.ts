import { test, expect } from "@playwright/test";
import { login } from "./helpers";

test.describe("viewer and history (AC03, AC12, T13)", () => {
  test("history lists briefings and opens viewer with seven thumbnails", async ({ page }) => {
    await login(page);
    const deckLink = page.locator('a[href^="/briefings/"]').first();
    const hasDeck = await deckLink.isVisible().catch(() => false);
    test.skip(!hasDeck, "No completed briefing in history — run verify:seven-slide first");
    await deckLink.click();
    await expect(page.getByRole("button", { name: /slide 1/i })).toBeVisible();
    const thumbs = page.locator('button[aria-label^="Slide "]');
    await expect(thumbs).toHaveCount(7);
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("link", { name: /download pptx/i })).toBeVisible();
  });

  test("pptx download returns octet stream", async ({ page }) => {
    await login(page);
    const href = await page.locator('a[href*="/download"]').first().getAttribute("href");
    test.skip(!href, "No downloadable briefing");
    const res = await page.request.get(href!);
    expect(res.status()).toBe(200);
    const ct = res.headers()["content-type"] ?? "";
    expect(ct).toMatch(/octet|presentation|zip/i);
  });
});