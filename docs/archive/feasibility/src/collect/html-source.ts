import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as cheerio from "cheerio";
import { PATHS } from "../paths.js";

const BLOCK_PATTERNS =
  /sorry, you have been blocked|just a moment|performing security verification|attention required/i;

export function visibleTextLength(html: string): number {
  const $ = cheerio.load(html);
  $("script, style, noscript").remove();
  return $("body").text().replace(/\s+/g, " ").trim().length;
}

export function isBlockedContent(html: string): boolean {
  const $ = cheerio.load(html);
  const t = $("body").text();
  return BLOCK_PATTERNS.test(t);
}

export function readBestPricingHtml(runId: string, competitorId: string): string {
  const candidates = [
    join(PATHS.raw, runId, `${competitorId}-pricing-playwright.html`),
    join(PATHS.raw, runId, `${competitorId}-pricing-http.html`),
  ].filter(existsSync);

  let best = "";
  let bestScore = -1;
  for (const path of candidates) {
    const html = readFileSync(path, "utf-8");
    if (isBlockedContent(html)) continue;
    const score = visibleTextLength(html);
    if (score > bestScore) {
      bestScore = score;
      best = html;
    }
  }
  if (best) return best;
  if (candidates[0]) return readFileSync(candidates[0], "utf-8");
  throw new Error(`No pricing HTML for ${competitorId} in run ${runId}`);
}

export function readBestHomeHtml(runId: string, competitorId: string): string {
  const candidates = [
    join(PATHS.raw, runId, `${competitorId}-homepage-playwright.html`),
    join(PATHS.raw, runId, `${competitorId}-homepage-http.html`),
  ].filter(existsSync);

  let best = "";
  let bestScore = -1;
  for (const path of candidates) {
    const html = readFileSync(path, "utf-8");
    if (isBlockedContent(html)) continue;
    const score = visibleTextLength(html);
    if (score > bestScore) {
      bestScore = score;
      best = html;
    }
  }
  if (best) return best;
  if (candidates[0]) return readFileSync(candidates[0], "utf-8");
  throw new Error(`No homepage HTML for ${competitorId}`);
}