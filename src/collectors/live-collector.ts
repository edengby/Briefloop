import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright";
import { applyBrowserNetworkPolicy, safeGoto } from "@/src/collectors/browser-policy";
import {
  classifyCapturedPageContent,
  type CaptureContentClass,
} from "@/src/core/capture-content";
import { cropPricingPresentationScreenshot } from "@/src/collectors/pricing-region";
import { getArtifactRoot } from "@/src/storage/db";
import { validateUrl } from "@/src/core/url-safety";

export type CollectResult = {
  captureId: string;
  kind: "home" | "pricing";
  requestedUrl: string;
  finalUrl: string;
  /** Display screenshot (viewport or pricing crop) for decks and UI */
  screenshotPath: string;
  /** Full-page evidence artifact when a crop/display variant exists */
  screenshotFullPath?: string;
  htmlPath: string;
  collectedAt: string;
  /** Browser operation succeeded */
  status: "ok" | "failed";
  failureCode?: string;
  contentClass: CaptureContentClass;
  renderedTextSample: string;
  collectionEngine?: "playwright" | "firecrawl";
};

async function hostFromUrl(url: string): Promise<string> {
  const parsed = await validateUrl(url, { checkDns: true });
  return parsed.hostname.toLowerCase();
}

export async function collectPageViaPlaywright(
  runId: string,
  competitorId: string,
  kind: "home" | "pricing",
  url: string,
): Promise<CollectResult> {
  const captureId = randomUUID();
  const runDir = path.join(getArtifactRoot(), runId, competitorId);
  fs.mkdirSync(runDir, { recursive: true });

  const host = await hostFromUrl(url);
  const allowedHosts = [host];

  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      locale: "en-US",
    });
    await applyBrowserNetworkPolicy(context, { allowedHosts });
    const page = await context.newPage();
    const { finalUrl } = await safeGoto(page, url, { allowedHosts });
    try {
      const accept = page.getByRole("button", { name: /accept|agree|allow|ok/i });
      if (await accept.isVisible({ timeout: 2500 })) await accept.click({ timeout: 2000 });
    } catch {
      /* no cookie banner */
    }
    if (kind === "pricing") {
      await page.waitForLoadState("networkidle", { timeout: 12_000 }).catch(() => undefined);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 3));
      await page.waitForTimeout(800);
      await page
        .getByText(/pro|business|pricing|plan/i)
        .first()
        .waitFor({ state: "visible", timeout: 10_000 })
        .catch(() => undefined);
    } else {
      await page.waitForTimeout(1200);
    }
    const htmlPath = path.join(runDir, `${kind}.html`);
    const renderedText = await page.evaluate(() =>
      document.body.innerText.replace(/\s+/g, " ").trim(),
    );
    const domHtml = await page.content();
    const htmlPayload = `<!-- briefloop-rendered-text\n${renderedText.slice(0, 120_000)}\n-->\n${domHtml}`;
    fs.writeFileSync(htmlPath, htmlPayload, "utf8");

    const contentClass = classifyCapturedPageContent(renderedText, domHtml, finalUrl);

    let screenshotPath = path.join(runDir, `${kind}-display.png`);
    let screenshotFullPath: string | undefined;

    if (kind === "pricing") {
      screenshotFullPath = path.join(runDir, `${kind}-full.png`);
      await page.screenshot({ path: screenshotFullPath, fullPage: true });
      const clip = await page.evaluate(() => {
        const els: Element[] = [];
        for (const sel of [
          '[class*="plan"]',
          '[class*="pricing"]',
          '[class*="tier"]',
          '[data-testid*="plan"]',
          '[data-testid*="pricing"]',
          "#pricing",
        ]) {
          document.querySelectorAll(sel).forEach((el) => els.push(el));
        }
        const cards = els.filter((el) => {
          const t = (el.textContent ?? "").replace(/\s+/g, " ");
          return (
            t.length >= 12 &&
            t.length <= 4_000 &&
            /\$\d/.test(t) &&
            /free|pro|business|teams|enterprise|core|month|annual|seat/i.test(t)
          );
        });
        if (cards.length === 0) return null;
        const rects = cards.map((el) => el.getBoundingClientRect());
        const top = Math.min(...rects.map((r) => r.top + window.scrollY));
        const bottom = Math.max(...rects.map((r) => r.bottom + window.scrollY));
        const pad = 48;
        const width = Math.min(1280, document.documentElement.clientWidth || 1280);
        const y = Math.max(0, top - pad);
        const height = Math.min(
          document.body.scrollHeight - y,
          Math.max(420, bottom - top + pad * 2),
        );
        return { x: 0, y, width, height };
      });
      if (clip) {
        await page.screenshot({ path: screenshotPath, clip });
      } else {
        await cropPricingPresentationScreenshot({
          fullScreenshotPath: screenshotFullPath,
          displayOutPath: screenshotPath,
          html: htmlPayload,
          competitorId,
        });
      }
    } else {
      screenshotPath = path.join(runDir, `${kind}-viewport.png`);
      await page.screenshot({ path: screenshotPath, fullPage: false });
    }

    const collectedAt = new Date().toISOString();
    return {
      captureId,
      kind,
      requestedUrl: url,
      finalUrl,
      screenshotPath,
      screenshotFullPath,
      htmlPath,
      collectedAt,
      status: "ok",
      contentClass,
      renderedTextSample: renderedText.slice(0, 500),
      collectionEngine: "playwright",
    };
  } catch (e) {
    return {
      captureId,
      kind,
      requestedUrl: url,
      finalUrl: url,
      screenshotPath: "",
      htmlPath: "",
      collectedAt: new Date().toISOString(),
      status: "failed",
      failureCode: e instanceof Error ? e.message.slice(0, 200) : "collect_failed",
      contentClass: "uncertain",
      renderedTextSample: "",
      collectionEngine: "playwright",
    };
  } finally {
    await browser.close();
  }
}

/** Default export name used across the app. */
export const collectPage = collectPageViaPlaywright;