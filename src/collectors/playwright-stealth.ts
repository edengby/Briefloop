import type { BrowserContext } from "playwright";

/** Reduce naive automation signals (same idea as local loop2 screenshot script). */
export async function applyCollectBrowserStealth(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => undefined });
  });
}