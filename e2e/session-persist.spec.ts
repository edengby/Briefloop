import { test, expect, chromium } from "@playwright/test";
import { login, ORIGIN } from "./helpers";
import { loadE2eIds } from "./fixture-ids";

test.describe("AC02 browser persistence", () => {
  test("session survives closing browser context", async () => {
    const browser = await chromium.launch();
    const context = await browser.newContext({ baseURL: ORIGIN });
    const page = await context.newPage();
    await login(page);
    const ids = loadE2eIds();
    await page.goto(`/briefings/${ids.manualPresentation}`);
    await expect(page.getByRole("button", { name: /slide 1/i })).toBeVisible();
    const cookieState = await context.storageState();
    await context.close();
    await browser.close();

    const browser2 = await chromium.launch();
    const context2 = await browser2.newContext({ baseURL: ORIGIN, storageState: cookieState });
    const page2 = await context2.newPage();
    await page2.goto(`/briefings/${ids.manualPresentation}`);
    await expect(page2.getByRole("button", { name: /slide 1/i })).toBeVisible();
    await browser2.close();
  });
});