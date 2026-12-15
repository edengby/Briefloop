import { chromium, type Browser, type Page } from "playwright";
import { VIEWPORT } from "../../playwright.config.js";

let browser: Browser | null = null;

export async function getBrowser(): Promise<Browser> {
  if (!browser) {
    browser = await chromium.launch({ headless: true });
  }
  return browser;
}

export async function closeBrowser(): Promise<void> {
  if (browser) {
    await browser.close();
    browser = null;
  }
}

export async function newPage(): Promise<Page> {
  const b = await getBrowser();
  const page = await b.newPage({ viewport: VIEWPORT });
  page.setDefaultTimeout(60_000);
  return page;
}

export async function dismissCookieBanner(
  page: Page,
  extraSelectors: string[] = [],
): Promise<boolean> {
  const selectors = [
    'button:has-text("Accept all")',
    'button:has-text("Accept All")',
    'button:has-text("Accept")',
    'button:has-text("I agree")',
    "#onetrust-accept-btn-handler",
    '[data-testid="cookie-accept"]',
    ...extraSelectors,
  ];
  for (const sel of selectors) {
    try {
      const loc = page.locator(sel).first();
      if (await loc.isVisible({ timeout: 2000 })) {
        await loc.click({ timeout: 3000 });
        await page.waitForTimeout(500);
        return true;
      }
    } catch {
      /* try next */
    }
  }
  return false;
}

export async function collectWithPlaywright(
  url: string,
  cookieSelectors: string[] = [],
): Promise<{
  finalUrl: string;
  html: string;
  title: string;
  visibleTextLength: number;
  cookieBanner: boolean;
  authRequired: boolean;
  antiBotSignals: string[];
  durationMs: number;
}> {
  const started = Date.now();
  const page = await newPage();
  const antiBotSignals: string[] = [];
  try {
    const resp = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
    try {
      await page.waitForLoadState("networkidle", { timeout: 15_000 });
    } catch {
      await page.waitForTimeout(3000);
    }
    const status = resp?.status() ?? 0;
    if (status === 403) antiBotSignals.push("playwright_403");
    if (status === 429) antiBotSignals.push("playwright_429");
    const cookieBanner = await dismissCookieBanner(page, cookieSelectors);
    const bodyText = await page.locator("body").innerText();
    const authRequired =
      /sign in|log in|create account/i.test(bodyText.slice(0, 3000)) &&
      /pricing|plan/i.test(url) === false &&
      bodyText.length < 500;
    const html = await page.content();
    const title = await page.title();
    return {
      finalUrl: page.url(),
      html,
      title,
      visibleTextLength: bodyText.replace(/\s+/g, " ").trim().length,
      cookieBanner,
      authRequired,
      antiBotSignals,
      durationMs: Date.now() - started,
    };
  } finally {
    await page.close();
  }
}