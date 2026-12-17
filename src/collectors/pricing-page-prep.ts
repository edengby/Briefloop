import type { Page } from "playwright";

async function clickIfVisible(page: Page, locator: ReturnType<Page["locator"]>): Promise<boolean> {
  try {
    if (await locator.first().isVisible({ timeout: 2_500 })) {
      await locator.first().click({ timeout: 3_000 });
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}

async function yearlyToggleLooksSelected(page: Page): Promise<boolean> {
  try {
    return await page
      .locator('[aria-selected="true"], [data-state="active"], [aria-checked="true"]')
      .filter({ hasText: /^yearly$/i })
      .first()
      .isVisible({ timeout: 800 });
  } catch {
    return false;
  }
}

/** Prefer monthly list prices when a billing toggle is visible (any competitor). */
export async function trySelectMonthlyBilling(page: Page): Promise<void> {
  const attempts: (() => ReturnType<Page["locator"]>)[] = [
    () => page.getByRole("tab", { name: /^monthly$/i }),
    () => page.getByRole("radio", { name: /^monthly$/i }),
    () => page.getByRole("button", { name: /^monthly$/i }),
    () => page.locator('[role="tablist"] >> text=/^monthly$/i'),
    () => page.getByText(/^monthly$/i, { exact: true }),
    () => page.locator("label, button, [role='tab']").filter({ hasText: /^monthly$/i }),
  ];

  for (let round = 0; round < 3; round += 1) {
    for (const mk of attempts) {
      if (await clickIfVisible(page, mk())) {
        await page.waitForTimeout(900);
        await page.waitForLoadState("networkidle", { timeout: 8_000 }).catch(() => undefined);
        break;
      }
    }
    if (!(await yearlyToggleLooksSelected(page))) return;
    await page.evaluate(() => {
      const nodes = [
        ...document.querySelectorAll("button, [role='tab'], label, span, div"),
      ];
      const monthly = nodes.find((n) => /^monthly$/i.test((n.textContent ?? "").trim()));
      if (monthly instanceof HTMLElement) monthly.click();
    });
    await page.waitForTimeout(700);
  }
}

/** Scroll plan grid into view and settle layout before full-page pricing screenshot. */
export async function preparePricingCapturePage(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
  await trySelectMonthlyBilling(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => {
    const headings = document.querySelectorAll("h1, h2, h3");
    for (const h of headings) {
      if (/^pricing$/i.test((h.textContent ?? "").trim())) {
        h.scrollIntoView({ block: "start", behavior: "instant" as ScrollBehavior });
        window.scrollBy(0, -24);
        return;
      }
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(700);
  await page
    .getByText(/(?:US\$|\$)\s*\d/)
    .first()
    .waitFor({ state: "visible", timeout: 12_000 })
    .catch(() => undefined);
}

/** Hero viewport: top of page, menus closed. */
export async function prepareHomepageViewport(page: Page): Promise<void> {
  await page.waitForLoadState("domcontentloaded", { timeout: 20_000 }).catch(() => undefined);
  for (let i = 0; i < 2; i += 1) {
    await page.keyboard.press("Escape").catch(() => undefined);
  }
  await page.evaluate(() => {
    document
      .querySelectorAll('[aria-expanded="true"]')
      .forEach((el) => (el as HTMLElement).click?.());
    window.scrollTo(0, 0);
  });
  await page.mouse.click(8, 8).catch(() => undefined);
  await page.waitForTimeout(700);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForLoadState("networkidle", { timeout: 12_000 }).catch(() => undefined);
}