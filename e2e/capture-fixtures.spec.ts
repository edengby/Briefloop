import { test, expect } from "@playwright/test";
import { login } from "./helpers";
import { loadE2eIds } from "./fixture-ids";

test.describe("E2E fixture captures (QA-DEF-001)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("lovable home capture API returns decodable PNG", async ({ page }) => {
    const ids = loadE2eIds();
    const url = `/api/presentations/${ids.manualPresentation}/capture?kind=home&competitor=lovable`;
    const res = await page.request.get(url);
    expect(res.status(), await res.text()).toBe(200);
    const ct = res.headers()["content-type"] ?? "";
    expect(ct).toMatch(/image\/png/i);
    const buf = Buffer.from(await res.body());
    expect(buf.length).toBeGreaterThan(100);
    expect(buf[0]).toBe(0x89);
    expect(buf.subarray(1, 4).toString("ascii")).toBe("PNG");
  });

  test("unavailable pricing fixture returns 404 capture (negative control)", async ({ page }) => {
    const ids = loadE2eIds();
    const url = `/api/presentations/${ids.manualPresentation}/capture?kind=pricing&competitor=replit`;
    const res = await page.request.get(url);
    expect(res.status()).toBe(404);
  });

  test("lovable homepage renders image in viewer", async ({ page }) => {
    const ids = loadE2eIds();
    await page.goto(`/briefings/${ids.manualPresentation}`);
    await page.getByRole("button", { name: /slide 2:/i }).click();
    await expect(page.getByText(/loading presentation/i)).toBeHidden({ timeout: 15_000 });
    const img = page.locator('img[src*="/capture?kind=home&competitor=lovable"]').first();
    await expect(img).toBeVisible({ timeout: 10_000 });
    const naturalWidth = await img.evaluate((el: HTMLImageElement) => el.naturalWidth);
    expect(naturalWidth).toBeGreaterThan(0);
  });
});