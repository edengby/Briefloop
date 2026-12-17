import type { Browser, BrowserContextOptions, LaunchOptions } from "playwright";
import { chromium } from "playwright";

/** Recent desktop Chrome on Windows — matches typical 1280×720 capture. */
export const DEFAULT_COLLECT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function envTruthy(name: string): boolean {
  const v = (process.env[name] ?? "").trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes";
}

export function playwrightHeaded(): boolean {
  if (!envTruthy("BRIEFLOOP_PLAYWRIGHT_HEADED")) return false;
  /** Docker/Linux workers have no X11 — headed launch fails without xvfb. */
  if (process.platform === "linux" && !process.env.DISPLAY?.trim()) {
    return false;
  }
  return true;
}

export function playwrightUserAgent(): string {
  const custom = process.env.BRIEFLOOP_PLAYWRIGHT_USER_AGENT?.trim();
  return custom && custom.length > 20 ? custom : DEFAULT_COLLECT_USER_AGENT;
}

/** Optional `chrome` / `msedge` when installed on the host (ignored if launch fails). */
export function playwrightChannel(): "chrome" | "msedge" | undefined {
  const ch = (process.env.BRIEFLOOP_PLAYWRIGHT_CHANNEL ?? "").trim().toLowerCase();
  if (ch === "chrome" || ch === "msedge") return ch;
  return undefined;
}

export function collectBrowserLaunchOptions(): LaunchOptions {
  const headed = playwrightHeaded();
  const channel = playwrightChannel();
  return {
    headless: !headed,
    channel,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-blink-features=AutomationControlled",
    ],
  };
}

export function collectBrowserContextOptions(
  overrides?: Partial<BrowserContextOptions>,
): BrowserContextOptions {
  return {
    viewport: { width: 1280, height: 720 },
    locale: "en-US",
    userAgent: playwrightUserAgent(),
    deviceScaleFactor: 1,
    ...overrides,
  };
}

export async function launchCollectBrowser(): Promise<Browser> {
  const opts = collectBrowserLaunchOptions();
  try {
    return await chromium.launch(opts);
  } catch (e) {
    if (opts.channel) {
      return chromium.launch({
        headless: opts.headless,
        args: opts.args,
      });
    }
    throw e;
  }
}