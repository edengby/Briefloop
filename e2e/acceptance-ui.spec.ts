import { test, expect } from "@playwright/test";
import { login, PASSWORD, ORIGIN } from "./helpers";
import { loadE2eIds } from "./fixture-ids";

test.describe("acceptance matrix — UI interactions", () => {
  test("[AUTH-06] Enter key submits login", async ({ page }) => {
    await page.goto("/login");
    await page.locator("#briefloop-password").fill(PASSWORD);
    await page.locator("#briefloop-password").press("Enter");
    await expect(page.getByRole("button", { name: /new briefing|generate/i })).toBeVisible({
      timeout: 15_000,
    });
  });

  test("[AUTH-07] session survives page refresh", async ({ page }) => {
    await login(page);
    await page.reload();
    await expect(page.getByRole("button", { name: /new briefing|generate/i })).toBeVisible();
  });

  test("[AUTH-09] session shared in second tab", async ({ browser }) => {
    const ctx = await browser.newContext({ baseURL: ORIGIN });
    const a = await ctx.newPage();
    await login(a);
    const b = await ctx.newPage();
    await b.goto("/");
    await expect(b.getByRole("button", { name: /new briefing|generate/i })).toBeVisible();
    await ctx.close();
  });

  test("[VIEW-06] Previous disabled on first slide", async ({ page }) => {
    const ids = loadE2eIds();
    await login(page);
    await page.goto(`/briefings/${ids.manualPresentation}`);
    await expect(page.getByText(/loading presentation/i)).toBeHidden({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: /^previous$/i })).toBeDisabled();
  });

  test("[VIEW-07] Next disabled on final slide", async ({ page }) => {
    const ids = loadE2eIds();
    await login(page);
    await page.goto(`/briefings/${ids.manualPresentation}`);
    await expect(page.getByText(/loading presentation/i)).toBeHidden({ timeout: 15_000 });
    await page.getByRole("button", { name: /slide 7:/i }).click();
    await expect(page.getByRole("button", { name: /^next$/i })).toBeDisabled();
  });

  test("[VIEW-08] arrow keys change slide", async ({ page }) => {
    const ids = loadE2eIds();
    await login(page);
    await page.goto(`/briefings/${ids.manualPresentation}`);
    await expect(page.getByText(/Slide 1 \/ 7/i)).toBeVisible({ timeout: 15_000 });
    await page.keyboard.press("ArrowRight");
    await expect(page.getByText(/Slide 2 \/ 7/i)).toBeVisible();
  });

  test("[VIEW-17] switching presentation shows loading then content", async ({ page }) => {
    const ids = loadE2eIds();
    await login(page);
    await page.goto(`/briefings/${ids.manualPresentation}`);
    await expect(page.getByText(/Slide 1 \/ 7/i)).toBeVisible({ timeout: 15_000 });
    await page.goto(`/briefings/${ids.stalePresentation}`);
    await expect(page.getByText(/loading presentation/i)).toBeVisible();
    await expect(page.getByText(/Slide 1 \/ 7/i)).toBeVisible({ timeout: 15_000 });
  });

  test("[BASE-07] summary shows baseline-unavailable not no-change", async ({ page }) => {
    const ids = loadE2eIds();
    await login(page);
    await page.goto(`/briefings/${ids.manualPresentation}`);
    await expect(page.getByText(/loading presentation/i)).toBeHidden({ timeout: 15_000 });
    await page.getByRole("button", { name: /slide 1:/i }).click();
    await expect(page.getByText(/no weekly baseline yet/i)).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByText(/no relevant verified pricing changes in this comparison period/i),
    ).toHaveCount(0);
  });

  test("[COMP-10] cancel add competitor makes no change", async ({ page }) => {
    await login(page);
    await page.goto("/settings");
    await page.getByTestId("settings-ready").waitFor();
    const before = await page.locator("ul li").filter({ hasText: "Lovable" }).count();
    await page.getByRole("button", { name: /add competitor/i }).first().click();
    await page.getByPlaceholder("Name").fill("Should Not Persist");
    await page.getByRole("button", { name: /^cancel$/i }).click();
    const after = await page.locator("ul li").filter({ hasText: "Lovable" }).count();
    expect(after).toBe(before);
    await expect(page.getByText("Should Not Persist")).toHaveCount(0);
  });

  test("[COMP-03] add competitor dialog fields visible", async ({ page }) => {
    await login(page);
    await page.goto("/settings");
    await page.getByTestId("settings-ready").waitFor();
    await page.getByRole("button", { name: /add competitor/i }).first().click();
    await expect(page.getByPlaceholder("Name")).toBeVisible();
    await expect(page.getByPlaceholder("Homepage URL")).toBeVisible();
    await expect(page.getByPlaceholder("Pricing URL")).toBeVisible();
  });

  test("[HIST-12] settings link reachable from sidebar", async ({ page }) => {
    await login(page);
    await page.getByRole("link", { name: /^settings$/i }).click();
    await expect(page).toHaveURL(/\/settings/);
    await page.getByTestId("settings-ready").waitFor();
  });

  test("[DEL-16] scheduled deck has no delete menu", async ({ page }) => {
    const ids = loadE2eIds();
    await login(page);
    await page.goto(`/briefings/${ids.scheduledPresentation}`);
    const row = page.locator("li").filter({
      has: page.locator(`a[href="/briefings/${ids.scheduledPresentation}"]`),
    });
    await expect(row.getByRole("button", { name: /presentation actions/i })).toHaveCount(0);
  });

  test("[ERROR-09] failed run does not remove other briefings", async ({ page }) => {
    const ids = loadE2eIds();
    await login(page);
    await expect(page.getByText(/briefing failed/i).first()).toBeVisible({ timeout: 15_000 });
    await page.goto(`/briefings/${ids.manualPresentation}`);
    await expect(page.getByText(/loading presentation/i)).toBeHidden({ timeout: 15_000 });
    await expect(page.getByText(/Slide 1 \/ 7/i)).toBeVisible();
  });
});