import { test, expect } from "@playwright/test";
import { login, ORIGIN } from "./helpers";
import { loadE2eIds } from "./fixture-ids";

test.describe("deletion rules (AC07)", () => {
  test("scheduled decks cannot be deleted from UI", async ({ page }) => {
    await login(page);
    const ids = loadE2eIds();
    await page.goto("/");
    const link = page.locator(`a[href="/briefings/${ids.scheduledPresentation}"]`);
    await expect(link).toBeVisible();
    const row = page.locator("li").filter({ has: link });
    await expect(row.getByRole("button", { name: /delete/i })).toHaveCount(0);
  });

  test("delete API rejects scheduled kind", async ({ page }) => {
    await login(page);
    const ids = loadE2eIds();
    const res = await page.request.delete(`/api/presentations/${ids.scheduledPresentation}`, {
      headers: { Origin: ORIGIN },
    });
    expect(res.status()).toBe(403);
  });

});