#!/usr/bin/env tsx
/**
 * Live collection: Playwright (Briefloop) vs Firecrawl API (local or docker).
 * Does not modify production pipeline — writes only under docs/experiments/firecrawl-eval/artifacts.
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ROUNDS, TARGETS, type Target } from "../config.js";
import { classifyCapturedPageContent } from "@/src/core/capture-content";
import { extractPricingFromDom, type SiteHook } from "@/src/collectors/extract/dom-pricing";
import { collectPage } from "@/src/collectors/live-collector";
import {
  briefloopHtmlFromFirecrawl,
  scrapeViaFirecrawlApi,
  type FirecrawlScrapeFormats,
} from "./firecrawl-scrape.js";

const evalRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const artifactsRoot = path.join(evalRoot, "artifacts");
const resultsPath = path.join(evalRoot, "results", "collection-results.json");

const engine = (process.env.FIRECRAWL_ENGINE ?? "local") as "local" | "docker";
const firecrawlBase = process.env.FIRECRAWL_API_URL ?? "http://127.0.0.1:3002";
const runId = process.env.RUN_ID ?? new Date().toISOString().replace(/[:.]/g, "-");

type RowMetrics = {
  round: number;
  engine: "playwright" | "firecrawl-local" | "firecrawl-docker";
  target: Target;
  requestedUrl: string;
  finalUrl: string;
  collectedAt: string;
  elapsedMs: number;
  rssMbPeak?: number;
  contentClass: string;
  screenshotPath: string;
  htmlPath: string;
  markdownPath: string;
  status: "ok" | "failed";
  failureCode?: string;
  pricingRows?: ReturnType<typeof extractPricingFromDom>;
  screenshotBytes?: number;
  cloudFallbackDetected?: boolean;
};

function ensureDir(p: string) {
  fs.mkdirSync(p, { recursive: true });
}

function writeScreenshotB64(b64: string | undefined, outPath: string): number {
  if (!b64) return 0;
  const buf = Buffer.from(b64.replace(/^data:image\/\w+;base64,/, ""), "base64");
  fs.writeFileSync(outPath, buf);
  return buf.length;
}

async function sampleRssDuring<T>(
  fn: () => Promise<T>,
): Promise<{ result: T; rssMbPeak: number }> {
  let peak = process.memoryUsage().rss;
  const iv = setInterval(() => {
    peak = Math.max(peak, process.memoryUsage().rss);
  }, 100);
  try {
    const result = await fn();
    return { result, rssMbPeak: Math.round(peak / 1024 / 1024) };
  } finally {
    clearInterval(iv);
  }
}

function firecrawlFormats(kind: Target["kind"]): FirecrawlScrapeFormats {
  const viewportShot = { type: "screenshot" as const, fullPage: false };
  const fullShot = { type: "screenshot" as const, fullPage: true };
  return kind === "pricing"
    ? ["markdown", "rawHtml", fullShot, viewportShot]
    : ["markdown", "rawHtml", viewportShot];
}

async function collectPlaywright(round: number, target: Target): Promise<RowMetrics> {
  const dir = path.join(artifactsRoot, runId, `round-${round}`, "playwright", target.competitorId);
  ensureDir(dir);
  const tempRun = path.join(artifactsRoot, "_tmp-runs", runId);
  process.env.ARTIFACT_ROOT = tempRun;
  const { result, rssMbPeak } = await sampleRssDuring(() =>
    collectPage(`fc-eval-${runId}`, target.competitorId, target.kind, target.url),
  );
  const htmlDest = path.join(dir, `${target.kind}.html`);
  const shotDest =
    result.screenshotPath && fs.existsSync(result.screenshotPath)
      ? path.join(dir, path.basename(result.screenshotPath))
      : path.join(dir, `${target.kind}-missing.png`);
  if (result.htmlPath && fs.existsSync(result.htmlPath)) {
    fs.copyFileSync(result.htmlPath, htmlDest);
  }
  if (result.screenshotPath && fs.existsSync(result.screenshotPath)) {
    fs.copyFileSync(result.screenshotPath, shotDest);
  }
  const mdPath = path.join(dir, `${target.kind}.md`);
  const htmlText = fs.existsSync(htmlDest) ? fs.readFileSync(htmlDest, "utf8") : "";
  const renderedMatch = htmlText.match(/<!-- briefloop-rendered-text\n([\s\S]*?)\n-->/);
  fs.writeFileSync(
    mdPath,
    renderedMatch?.[1] ?? result.renderedTextSample ?? "",
    "utf8",
  );
  const pricingRows =
    target.kind === "pricing" && htmlText
      ? extractPricingFromDom(htmlText, target.siteHook as SiteHook)
      : undefined;
  return {
    round,
    engine: "playwright",
    target,
    requestedUrl: target.url,
    finalUrl: result.finalUrl,
    collectedAt: result.collectedAt,
    elapsedMs: 0,
    rssMbPeak,
    contentClass: result.contentClass,
    screenshotPath: shotDest,
    htmlPath: htmlDest,
    markdownPath: mdPath,
    status: result.status,
    failureCode: result.failureCode,
    pricingRows,
    screenshotBytes: fs.existsSync(shotDest) ? fs.statSync(shotDest).size : 0,
  };
}

async function collectFirecrawl(round: number, target: Target): Promise<RowMetrics> {
  const engineLabel = engine === "docker" ? "firecrawl-docker" : "firecrawl-local";
  const dir = path.join(artifactsRoot, runId, `round-${round}`, engineLabel, target.competitorId);
  ensureDir(dir);
  const formats = firecrawlFormats(target.kind);
  const { result, rssMbPeak } = await sampleRssDuring(() =>
    scrapeViaFirecrawlApi(firecrawlBase, target.url, formats, 90_000),
  );
  const collectedAt = new Date().toISOString();
  const meta = result.data?.metadata ?? {};
  const finalUrl = String(meta.sourceURL ?? meta.url ?? target.url);
  const rawHtml = result.data?.rawHtml ?? result.data?.html;
  const markdown = result.data?.markdown ?? "";
  const htmlPath = path.join(dir, `${target.kind}.html`);
  const mdPath = path.join(dir, `${target.kind}.md`);
  const briefHtml = briefloopHtmlFromFirecrawl(rawHtml, markdown, finalUrl);
  fs.writeFileSync(htmlPath, briefHtml, "utf8");
  fs.writeFileSync(mdPath, markdown, "utf8");
  const renderedMatch = briefHtml.match(/<!-- briefloop-rendered-text\n([\s\S]*?)\n-->/);
  const renderedText = renderedMatch?.[1] ?? "";
  const contentClass = classifyCapturedPageContent(renderedText, briefHtml, finalUrl);
  const shotPath =
    target.kind === "pricing"
      ? path.join(dir, `${target.kind}-viewport.png`)
      : path.join(dir, `${target.kind}-viewport.png`);
  const fullPath = path.join(dir, `${target.kind}-full.png`);
  let screenshotBytes = 0;
  const shotField = result.data?.screenshot;
  if (typeof shotField === "string") {
    screenshotBytes = writeScreenshotB64(shotField, shotPath);
  }
  const pricingRows =
    target.kind === "pricing" ? extractPricingFromDom(briefHtml, target.siteHook as SiteHook) : undefined;
  return {
    round,
    engine: engineLabel,
    target,
    requestedUrl: target.url,
    finalUrl,
    collectedAt,
    elapsedMs: result.elapsedMs,
    rssMbPeak,
    contentClass,
    screenshotPath: screenshotBytes > 0 ? shotPath : "",
    htmlPath,
    markdownPath: mdPath,
    status: result.success ? "ok" : "failed",
    failureCode: result.error,
    pricingRows,
    screenshotBytes,
    cloudFallbackDetected: result.error?.includes("Cloud") ?? false,
  };
}

async function main() {
  ensureDir(path.join(evalRoot, "results"));
  const rows: RowMetrics[] = [];

  for (let round = 1; round <= ROUNDS; round++) {
    for (const target of TARGETS) {
      console.log(`[round ${round}] playwright ${target.competitorId} ${target.kind}`);
      const pwStart = Date.now();
      const pw = await collectPlaywright(round, target);
      pw.elapsedMs = Date.now() - pwStart;
      rows.push(pw);

      console.log(`[round ${round}] firecrawl ${target.competitorId} ${target.kind}`);
      const fc = await collectFirecrawl(round, target);
      rows.push(fc);
    }
  }

  const summary = {
    runId,
    host: os.hostname(),
    platform: os.platform(),
    engine,
    firecrawlBase,
    rounds: ROUNDS,
    recordedAt: new Date().toISOString(),
    rows,
  };
  fs.writeFileSync(resultsPath, JSON.stringify(summary, null, 2), "utf8");
  console.log(`Wrote ${resultsPath} (${rows.length} rows)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});