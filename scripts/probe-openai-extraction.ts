#!/usr/bin/env tsx
import fs from "node:fs";
import path from "node:path";
import { extractPricingViaOpenAi } from "@/src/pricing-extraction/openai-provider";

function loadEnvFile(): void {
  const envPath = path.join(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([^#=]+)=(.*)$/);
    if (m) process.env[m[1]!.trim()] = m[2]!.trim();
  }
}

async function main(): Promise<void> {
  loadEnvFile();
  const htmlPath = process.argv[2] ?? "tmp-lovable-pricing.html";
  const html = fs.readFileSync(htmlPath, "utf8");
  const outDir = path.join(process.cwd(), "tmp-extraction-lovable");
  const { response, meta } = await extractPricingViaOpenAi({
    competitorName: "Lovable",
    sourceUrl: "https://lovable.dev/pricing",
    capturedAt: new Date().toISOString(),
    html,
    artifactDir: outDir,
  });
  console.log(JSON.stringify({ meta, extractionStatus: response.extractionStatus, rowCount: response.rows.length, limitations: response.coverageLimitations, firstRow: response.rows[0] }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});