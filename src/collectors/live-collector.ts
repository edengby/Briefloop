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
    const screenshotPath = path.join(runDir, `${kind}-viewport.png`);
    const htmlPath = path.join(runDir, `${kind}.html`);
    const renderedText = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " ").trim());
    await page.screenshot({ path: screenshotPath, fullPage: kind === "pricing" });
    const domHtml = await page.content();
    const htmlPayload = `<!-- briefloop-rendered-text\n${renderedText.slice(0, 120_000)}\n-->\n${domHtml}`;
    fs.writeFileSync(htmlPath, htmlPayload, "utf8");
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