import { test, expect } from "@playwright/test";
import { login, ORIGIN } from "./helpers";

test.describe("deletion rules (AC07)", () => {
  test("scheduled decks cannot be deleted from UI", async ({ page }) => {
    await login(page);
    const items = page.locator("li");
    const count = await items.count();
    let foundScheduled = false;
    for (let i = 0; i < count; i++) {
      const row = items.nth(i);
      const text = await row.innerText();
      if (/scheduled/i.test(text)) {
        foundScheduled = true;
        await expect(row.getByRole("button", { name: /delete/i })).toHaveCount(0);
      }
    }
    test.skip(!foundScheduled, "No scheduled presentation visible in history");
  });

  test("delete API rejects scheduled kind", async ({ page }) => {
    test.skip(true, "Scheduled decks are not exposed on /api/presentations; covered in integration/ presentation-delete.test.ts");
  });
});