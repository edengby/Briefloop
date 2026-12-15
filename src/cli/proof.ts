#!/usr/bin/env tsx
import fs from "node:fs";
import path from "node:path";
import { assertProofNetworkPolicy, runReplayProof } from "@/src/proof/replay-pipeline";

async function main(): Promise<void> {
  assertProofNetworkPolicy();
  const outDir = path.join(process.cwd(), "fixtures", "proof-output");
  const started = new Date().toISOString();
  const { errors, log } = await runReplayProof(outDir);

  const runLog = {
    started_at: started,
    mode: "replay",
    evidence_mode: "recorded",
    cost_usd: 0,
    errors,
    steps: log,
    outputs: {
      assignment: "fixtures/proof-output/assignment-sample-result.json",
      pptx: "fixtures/proof-output/proof-briefing.pptx",
      slideModel: "fixtures/proof-output/slide-model.json",
      manifest: "fixtures/proof-output/manifest.json",
    },
  };
  fs.writeFileSync(path.join(outDir, "run-log.json"), `${JSON.stringify(runLog, null, 2)}\n`);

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