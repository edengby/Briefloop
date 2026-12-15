import type { BrowserContext, Page, Route } from "playwright";
import {
  shouldAbortBrowserRequest,
  validateRedirectChain,
  validateUrl,
} from "@/src/core/url-safety";

export type SafeBrowseOptions = {
  allowedHosts: string[];
  onRedirect?: (from: string, to: string) => void;
};

export async function applyBrowserNetworkPolicy(
  context: BrowserContext,
  opts: SafeBrowseOptions,
): Promise<void> {
  const allowed = new Set(opts.allowedHosts.map((h) => h.toLowerCase()));

  await context.route("**/*", (route: Route) => {
    const url = route.request().url();
    const decision = shouldAbortBrowserRequest(url, allowed);
    if (decision.abort) {
      void route.abort("blockedbyclient");
      return;
    }
    void route.continue();
  });
}

export async function safeGoto(
  page: Page,
  targetUrl: string,
  opts: SafeBrowseOptions,
): Promise<{ finalUrl: string; redirectHops: number }> {
  const allowed = new Set(opts.allowedHosts.map((h) => h.toLowerCase()));
  await validateUrl(targetUrl, { checkDns: true });

  let redirectHops = 0;
  let lastUrl = targetUrl;

  page.on("response", (response) => {
    const status = response.status();
    if (status >= 300 && status < 400) {
      const loc = response.headers()["location"];
      if (loc) {
        redirectHops += 1;
        const resolved = new URL(loc, response.url()).toString();
        opts.onRedirect?.(lastUrl, resolved);
        lastUrl = resolved;
        void validateRedirectChain(targetUrl, resolved, redirectHops).catch(() => {
          /* navigation will fail or page closes */
        });
      }
    }
  });

  const response = await page.goto(targetUrl, {
    waitUntil: "domcontentloaded",
    timeout: 60_000,
  });

  const finalUrl = page.url();
  await validateRedirectChain(targetUrl, finalUrl, redirectHops);

  const finalHost = new URL(finalUrl).hostname.toLowerCase();
  if (!allowed.has(finalHost)) {
    throw new Error(`Final URL host not allowlisted: ${finalHost}`);
  }

  if (!response) {
    throw new Error("Navigation returned no response");
  }

  return { finalUrl, redirectHops };
}