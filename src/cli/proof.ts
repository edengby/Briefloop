#!/usr/bin/env tsx
import fs from "node:fs";
import path from "node:path";
import { decide } from "@/src/core/decide";
import { loadCasesFile } from "@/src/core/schemas/parse-cases";
import {
  extractPricingFromDom,
  type SiteHook,
} from "@/src/collectors/extract/dom-pricing";
import { normalizeInventory } from "@/src/core/pricing-normalize";
import { comparePlanInventories } from "@/src/core/compare";
import { runMigrations } from "@/src/storage/migrate";
import { closeDb } from "@/src/storage/db";

const root = process.cwd();
const outDir = path.join(root, "fixtures", "proof-output");

function assertNoNetwork(): void {
  if (process.env.BRIEFLOOP_PROOF_ALLOW_NETWORK === "1") return;
  process.env.BRIEFLOOP_PROOF = "1";
}

function loadRecordedHtml(name: string): string {
  const p = path.join(root, "fixtures", "recorded", name);
  if (!fs.existsSync(p)) {
    throw new Error(`Missing recorded fixture: ${p}`);
  }
  return fs.readFileSync(p, "utf8");
}

async function main(): Promise<void> {
  assertNoNetwork();
  fs.mkdirSync(outDir, { recursive: true });

  const started = new Date().toISOString();
  const errors: string[] = [];
  const log: string[] = [];

  runMigrations();

  const samplePath = path.join(root, "fixtures", "controlled", "assignment-sample-cases.json");
  const assignmentOut = decide(loadCasesFile(samplePath), { evidenceMode: "recorded" });
  fs.writeFileSync(
    path.join(outDir, "assignment-sample-result.json"),
    `${JSON.stringify(assignmentOut, null, 2)}\n`,
  );
  log.push("assignment sample decide() ok");

  const hooks: { file: string; hook: SiteHook }[] = [
    { file: "lovable-pricing-snippet.html", hook: "lovable" },
    { file: "bolt-pricing-snippet.html", hook: "bolt" },
  ];

  const extractionReport: Record<string, unknown>[] = [];
  for (const { file, hook } of hooks) {
    const html = loadRecordedHtml(file);
    const rows = extractPricingFromDom(html, hook);
    const normalized = normalizeInventory(rows);
    const verified = normalized.filter((p) => p.verified && p.price.kind === "known");
    extractionReport.push({
      file,
      hook,
      evidence_mode: "recorded",
      planCount: rows.length,
      verifiedCount: verified.length,
      labels: verified.map((p) => ({
        plan: p.planName,
        amount: p.price.kind === "known" ? p.price.amount : null,
      })),
    });
  }
  fs.writeFileSync(
    path.join(outDir, "recorded-extraction.json"),
    `${JSON.stringify(extractionReport, null, 2)}\n`,
  );
  log.push("recorded extraction pass");

  const unchanged = comparePlanInventories(
    normalizeInventory(extractPricingFromDom(loadRecordedHtml("lovable-pricing-snippet.html"), "lovable")),
    normalizeInventory(extractPricingFromDom(loadRecordedHtml("lovable-pricing-snippet.html"), "lovable")),
  );
  if (unchanged.changes.length !== 0) {
    errors.push("unchanged scenario produced changes");
  } else {
    log.push("no-change scenario ok");
  }

  const runLog = {
    started_at: started,
    mode: "replay",
    evidence_mode: "recorded",
    cost_usd: 0,
    errors,
    steps: log,
    outputs: {
      assignment: "fixtures/proof-output/assignment-sample-result.json",
      extraction: "fixtures/proof-output/recorded-extraction.json",
    },
  };
  fs.writeFileSync(path.join(outDir, "run-log.json"), `${JSON.stringify(runLog, null, 2)}\n`);

  closeDb();

  if (errors.length) {
    console.error("proof failed:", errors.join("; "));
    process.exit(1);
  }
  console.log("proof ok — outputs in fixtures/proof-output/");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});