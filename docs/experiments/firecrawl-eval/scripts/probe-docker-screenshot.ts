#!/usr/bin/env tsx
/** Probe full Docker stack for screenshot format support (expect unsupported per docs). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { scrapeViaFirecrawlApi, waitForFirecrawlHealth } from "./firecrawl-scrape.js";

const evalRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const base = process.env.FIRECRAWL_API_URL ?? "http://127.0.0.1:3002";

async function main() {
  const out = {
    recordedAt: new Date().toISOString(),
    base,
    health: await waitForFirecrawlHealth(base, 10_000),
    screenshotProbe: await scrapeViaFirecrawlApi(
      base,
      "https://example.com",
      ["markdown", { type: "screenshot" }],
      60_000,
    ),
  };
  const dest = path.join(evalRoot, "results", "docker-screenshot-probe.json");
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, JSON.stringify(out, null, 2), "utf8");
  console.log(`Wrote ${dest}`);
}

main();