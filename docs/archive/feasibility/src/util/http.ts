import { writeFileSync } from "node:fs";
import { join } from "node:path";
import * as cheerio from "cheerio";
import { PATHS, ensureDir } from "../paths.js";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 BrightloopFeasibility/0.1";

export interface HttpFetchResult {
  requestedUrl: string;
  finalUrl: string;
  status: number;
  durationMs: number;
  html: string;
  headers: Record<string, string>;
  antiBotSignals: string[];
}

export async function fetchPage(url: string): Promise<HttpFetchResult> {
  const started = Date.now();
  const antiBotSignals: string[] = [];
  const res = await fetch(url, {
    redirect: "follow",
    headers: {
      "User-Agent": UA,
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });
  const durationMs = Date.now() - started;
  const html = await res.text();
  const headers: Record<string, string> = {};
  res.headers.forEach((v, k) => {
    headers[k] = v;
  });

  if (res.status === 403) antiBotSignals.push("http_403");
  if (res.status === 429) antiBotSignals.push("http_429");
  if (/cf-ray|cloudflare/i.test(headers["server"] ?? "")) antiBotSignals.push("cloudflare_hint");
  if (/captcha|challenge/i.test(html.slice(0, 5000))) antiBotSignals.push("captcha_in_html");

  return {
    requestedUrl: url,
    finalUrl: res.url,
    status: res.status,
    durationMs,
    html,
    headers,
    antiBotSignals,
  };
}

export function analyzeHtml(html: string): {
  title: string;
  visibleTextLength: number;
  meaningfulContent: boolean;
  jsRequired: boolean;
} {
  const $ = cheerio.load(html);
  $("script, style, noscript").remove();
  const text = $("body").text().replace(/\s+/g, " ").trim();
  const title = $("title").text().trim();
  const jsRequired =
    text.length < 200 &&
    (/__NEXT_DATA__|id="root"|id="__nuxt"|data-reactroot/i.test(html) ||
      html.includes("vite") ||
      html.includes("_app"));
  return {
    title,
    visibleTextLength: text.length,
    meaningfulContent: text.length >= 200,
    jsRequired,
  };
}

export function saveRawHtml(
  runId: string,
  competitorId: string,
  pageKind: string,
  mode: string,
  html: string,
): string {
  const dir = join(PATHS.raw, runId);
  ensureDir(dir);
  const file = join(dir, `${competitorId}-${pageKind}-${mode}.html`);
  writeFileSync(file, html, "utf-8");
  return file;
}

export function discoverPricingUrl(html: string, baseUrl: string): string | undefined {
  const $ = cheerio.load(html);
  const links = new Set<string>();
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href")?.trim();
    if (!href) return;
    const text = $(el).text().toLowerCase();
    if (!/pricing|plans|price/i.test(href) && !/pricing|plans|price/i.test(text)) return;
    try {
      const u = new URL(href, baseUrl);
      if (u.hostname === new URL(baseUrl).hostname) links.add(u.toString());
    } catch {
      /* ignore */
    }
  });
  return [...links][0];
}