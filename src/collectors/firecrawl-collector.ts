import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  classifyCapturedPageContent,
  hasMeaningfulCompetitorPricingOrMarketing,
  visibleTextFromCapturedHtml,
} from "@/src/core/capture-content";
import {
  firecrawlApiToken,
  firecrawlApiUrl,
  firecrawlScrapeTimeoutMs,
} from "@/src/config/pipeline";
import { validateUrl } from "@/src/core/url-safety";
import { getArtifactRoot } from "@/src/storage/db";
import {
  briefloopHtmlFromFirecrawl,
  scrapeViaFirecrawlApi,
  type FirecrawlScrapeFormats,
} from "@/src/collectors/firecrawl/client";
import { cropPricingPresentationScreenshot } from "@/src/collectors/pricing-region";
import type { CollectResult } from "@/src/collectors/live-collector";

async function assertUrlAllowed(url: string): Promise<void> {
  await validateUrl(url, { checkDns: true });
}

function writeScreenshotBase64(dest: string, b64?: string): boolean {
  if (!b64) return false;
  const raw = b64.startsWith("data:") ? b64.split(",")[1] : b64;
  if (!raw) return false;
  fs.writeFileSync(dest, Buffer.from(raw, "base64"));
  return true;
}

export async function collectPageViaFirecrawl(
  runId: string,
  competitorId: string,
  kind: "home" | "pricing",
  url: string,
): Promise<CollectResult> {
  const captureId = randomUUID();
  const runDir = path.join(getArtifactRoot(), runId, competitorId);
  fs.mkdirSync(runDir, { recursive: true });

  try {
    await assertUrlAllowed(url);
    const base = firecrawlApiUrl();
    const formats: FirecrawlScrapeFormats =
      kind === "pricing"
        ? [
            "markdown",
            "rawHtml",
            { type: "screenshot", fullPage: true, viewport: { width: 1280, height: 720 } },
          ]
        : [
            "markdown",
            "rawHtml",
            { type: "screenshot", fullPage: false, viewport: { width: 1280, height: 720 } },
          ];

    const scrape = await scrapeViaFirecrawlApi(
      base,
      url,
      formats,
      firecrawlScrapeTimeoutMs(),
      firecrawlApiToken(),
    );

    if (!scrape.success || !scrape.data) {
      return {
        captureId,
        kind,
        requestedUrl: url,
        finalUrl: url,
        screenshotPath: "",
        htmlPath: "",
        collectedAt: new Date().toISOString(),
        status: "failed",
        failureCode: scrape.error?.slice(0, 200) ?? "firecrawl_failed",
        contentClass: "uncertain",
        renderedTextSample: "",
      };
    }

    const finalUrl =
      scrape.data.metadata?.sourceURL ?? scrape.data.metadata?.url ?? url;
    const htmlPayload = briefloopHtmlFromFirecrawl(
      scrape.data.rawHtml ?? scrape.data.html,
      scrape.data.markdown,
      finalUrl,
    );
    const htmlPath = path.join(runDir, `${kind}.html`);
    fs.writeFileSync(htmlPath, htmlPayload, "utf8");

    const markdownText =
      scrape.data.markdown?.replace(/\s+/g, " ").trim().slice(0, 120_000) ?? "";
    const visibleFromHtml = visibleTextFromCapturedHtml(htmlPayload);
    const renderedText =
      kind === "pricing" &&
      hasMeaningfulCompetitorPricingOrMarketing(visibleFromHtml) &&
      !hasMeaningfulCompetitorPricingOrMarketing(markdownText)
        ? visibleFromHtml.slice(0, 120_000)
        : markdownText.length > 0
          ? markdownText
          : visibleFromHtml.slice(0, 120_000);
    const contentClass = classifyCapturedPageContent(
      renderedText,
      htmlPayload,
      finalUrl,
    );

    const fullPath = path.join(runDir, `${kind}-full.png`);
    const displayPath = path.join(runDir, `${kind}-display.png`);
    const viewportPath = path.join(runDir, `${kind}-viewport.png`);
    let screenshotPath = kind === "home" ? viewportPath : displayPath;
    let screenshotFullPath: string | undefined;

    const gotShot = writeScreenshotBase64(fullPath, scrape.data.screenshot as string | undefined);
    if (!gotShot) {
      screenshotPath = "";
    } else if (kind === "home") {
      fs.copyFileSync(fullPath, viewportPath);
      screenshotPath = viewportPath;
    } else {
      screenshotFullPath = fullPath;
      const region = await cropPricingPresentationScreenshot({
        fullScreenshotPath: fullPath,
        displayOutPath: displayPath,
        html: htmlPayload,
        competitorId,
        finalUrl,
      });
      if (region.method === "site_fallback" || region.method === "unavailable") {
        /* displayPath already full-page fallback copy */
      }
      screenshotPath = displayPath;
    }

    return {
      captureId,
      kind,
      requestedUrl: url,
      finalUrl,
      screenshotPath,
      screenshotFullPath,
      htmlPath,
      collectedAt: new Date().toISOString(),
      status: gotShot ? "ok" : "failed",
      failureCode: gotShot ? undefined : "screenshot_missing",
      contentClass,
      renderedTextSample: renderedText.slice(0, 500),
      collectionEngine: "firecrawl",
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
      failureCode: e instanceof Error ? e.message.slice(0, 200) : "firecrawl_failed",
      contentClass: "uncertain",
      renderedTextSample: "",
      collectionEngine: "firecrawl",
    };
  }
}