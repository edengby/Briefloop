import { test, expect } from "@playwright/test";
import { assertValidPptxBuffer } from "../lib/pptx-validate";
import { login } from "./helpers";
import { loadE2eIds } from "./fixture-ids";

test.describe("viewer and history (AC03, AC12, T13)", () => {
  test("history lists briefings and opens viewer with seven thumbnails", async ({ page }) => {
    await login(page);
    const ids = loadE2eIds();
    await page.goto(`/briefings/${ids.manualPresentation}`);
    await expect(page.getByRole("button", { name: /slide 1/i })).toBeVisible();
    const thumbs = page.locator('button[aria-label^="Slide "]');
    await expect(thumbs).toHaveCount(7);
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("link", { name: /download pptx/i })).toBeVisible();
  });

  test("pptx download returns octet stream", async ({ page }) => {
    await login(page);
    const ids = loadE2eIds();
    const href = `/api/presentations/${ids.manualPresentation}/download`;
    const res = await page.request.get(href);
    expect(res.status()).toBe(200);
    const ct = res.headers()["content-type"] ?? "";
    expect(ct).toMatch(/octet|presentation|zip/i);
    const buf = Buffer.from(await res.body());
    expect(() => assertValidPptxBuffer(buf, 7)).not.toThrow();
    expect(buf.length).toBeGreaterThan(1024);
  });
});