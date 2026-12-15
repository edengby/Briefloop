import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright";
import { applyBrowserNetworkPolicy, safeGoto } from "@/src/collectors/browser-policy";
import { getArtifactRoot } from "@/src/storage/db";
import { validateUrl } from "@/src/core/url-safety";

export type CollectResult = {
  captureId: string;
  kind: "home" | "pricing";
  requestedUrl: string;
  finalUrl: string;
  screenshotPath: string;
  htmlPath: string;
  collectedAt: string;
  status: "ok" | "failed";
  failureCode?: string;
};

async function hostFromUrl(url: string): Promise<string> {
  const parsed = await validateUrl(url, { checkDns: true });
  return parsed.hostname.toLowerCase();
}

export async function collectPage(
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
    await page.waitForTimeout(1500);
    const screenshotPath = path.join(runDir, `${kind}-viewport.png`);
    const htmlPath = path.join(runDir, `${kind}.html`);
    await page.screenshot({ path: screenshotPath, fullPage: false });
    fs.writeFileSync(htmlPath, await page.content(), "utf8");
    const collectedAt = new Date().toISOString();
    return {
      captureId,
      kind,
      requestedUrl: url,
      finalUrl,
      screenshotPath,
      htmlPath,
      collectedAt,
      status: "ok",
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
    };
  } finally {
    await browser.close();
  }
}