import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { applyBrowserNetworkPolicy, safeGoto } from "@/src/collectors/browser-policy";
import {
  collectBrowserContextOptions,
  launchCollectBrowser,
} from "@/src/collectors/playwright-launch";
import { applyCollectBrowserStealth } from "@/src/collectors/playwright-stealth";
import {
  briefloopPlaywrightSettleMs,
  pricingDisplayUsesViewport,
} from "@/src/config/pipeline";
import {
  classifyCapturedPageContent,
  type CaptureContentClass,
} from "@/src/core/capture-content";
import {
  prepareHomepageViewport,
  preparePricingCapturePage,
} from "@/src/collectors/pricing-page-prep";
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

  const browser = await launchCollectBrowser();

  try {
    const context = await browser.newContext(collectBrowserContextOptions());
    await applyCollectBrowserStealth(context);
    await applyBrowserNetworkPolicy(context, { allowedHosts });
    const page = await context.newPage();
    const { finalUrl } = await safeGoto(page, url, { allowedHosts });
    await page.waitForTimeout(briefloopPlaywrightSettleMs());
    try {
      const accept = page.getByRole("button", { name: /accept|agree|allow|ok/i });
      if (await accept.isVisible({ timeout: 2500 })) await accept.click({ timeout: 2000 });
    } catch {
      /* no cookie banner */
    }
    if (kind === "pricing") {
      await preparePricingCapturePage(page);
    } else {
      await prepareHomepageViewport(page);
    }
    const htmlPath = path.join(runDir, `${kind}.html`);
    const renderedText = await page.evaluate(() =>
      document.body.innerText.replace(/\s+/g, " ").trim(),
    );
    const domHtml = await page.content();
    const htmlPayload = `<!-- briefloop-rendered-text\n${renderedText.slice(0, 120_000)}\n-->\n<!-- briefloop-collection-engine playwright -->\n${domHtml}`;
    fs.writeFileSync(htmlPath, htmlPayload, "utf8");

    const contentClass = classifyCapturedPageContent(renderedText, domHtml, finalUrl);

    let screenshotPath = path.join(runDir, `${kind}-display.png`);
    let screenshotFullPath: string | undefined;

    if (kind === "pricing") {
      screenshotFullPath = path.join(runDir, `${kind}-full.png`);
      await page.screenshot({ path: screenshotFullPath, fullPage: true });
      if (pricingDisplayUsesViewport()) {
        await page.screenshot({ path: screenshotPath, fullPage: false });
      } else {
        const { cropPricingPresentationScreenshot } = await import(
          "@/src/collectors/pricing-region"
        );
        await cropPricingPresentationScreenshot({
          fullScreenshotPath: screenshotFullPath,
          displayOutPath: screenshotPath,
          html: htmlPayload,
          competitorId,
          finalUrl,
        });
      }
    } else {
      screenshotPath = path.join(runDir, `${kind}-viewport.png`);
      await prepareHomepageViewport(page);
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
    const htmlPath = path.join(runDir, `${kind}.html`);
    const fullPath = path.join(runDir, `${kind}-full.png`);
    const displayPath = path.join(runDir, `${kind}-display.png`);
    let screenshotPath = "";
    let screenshotFullPath: string | undefined;
    let htmlPathOut = "";
    let contentClass: CaptureContentClass = "uncertain";
    let renderedTextSample = "";
    if (kind === "pricing" && fs.existsSync(fullPath) && fs.existsSync(htmlPath)) {
      try {
        const htmlPayload = fs.readFileSync(htmlPath, "utf8");
        renderedTextSample = htmlPayload.slice(0, 500);
        contentClass = classifyCapturedPageContent("", htmlPayload, url);
        const { cropPricingPresentationScreenshot } = await import(
          "@/src/collectors/pricing-region"
        );
        await cropPricingPresentationScreenshot({
          fullScreenshotPath: fullPath,
          displayOutPath: displayPath,
          html: htmlPayload,
          competitorId,
          finalUrl: url,
        });
        if (fs.existsSync(displayPath)) {
          screenshotPath = displayPath;
          screenshotFullPath = fullPath;
          htmlPathOut = htmlPath;
        }
      } catch {
        /* salvage failed */
      }
    }
    return {
      captureId,
      kind,
      requestedUrl: url,
      finalUrl: url,
      screenshotPath,
      htmlPath: htmlPathOut,
      screenshotFullPath,
      collectedAt: new Date().toISOString(),
      status: screenshotPath ? "ok" : "failed",
      failureCode: e instanceof Error ? e.message.slice(0, 200) : "collect_failed",
      contentClass,
      renderedTextSample,
      collectionEngine: "playwright",
    };
  } finally {
    await browser.close();
  }
}

/** Default export name used across the app. */
export const collectPage = collectPageViaPlaywright;