/**
 * Headless verification of Bolt vertical slice (worker path).
 * Usage: npm run db:migrate && tsx scripts/verify-vertical-slice.ts
 */
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { runMigrations } from "@/src/storage/migrate";
import { closeDb, getArtifactRoot, getDb } from "@/src/storage/db";
import { enqueueRun } from "@/src/worker/queue";
import { processManualRun } from "@/src/worker/process-run";

async function main() {
  const t0 = Date.now();
  runMigrations();
  const runId = randomUUID();
  const db = getDb();
  db.prepare(
    `INSERT INTO runs (id, trigger, mode, status, frozen_config_json) VALUES (?, 'manual', 'live', 'queued', ?)`,
  ).run(runId, JSON.stringify({ competitors: ["bolt"] }));
  enqueueRun(runId);

  const job = db
    .prepare(`SELECT id FROM job_queue WHERE run_id = ?`)
    .get(runId) as { id: string };

  await processManualRun(runId);
  db.prepare(`UPDATE job_queue SET status = 'completed' WHERE id = ?`).run(job.id);
  db.prepare(`UPDATE runs SET status = 'completed', completed_at = datetime('now') WHERE id = ?`).run(
    runId,
  );

  const pres = db
    .prepare(`SELECT id, pptx_path AS pptxPath, slide_model_path AS modelPath FROM presentations WHERE run_id = ?`)
    .get(runId) as { id: string; pptxPath: string; modelPath: string };

  const caps = db
    .prepare(
      `SELECT kind, status, screenshot_path AS shot, collected_at AS at FROM captures WHERE run_id = ?`,
    )
    .all(runId) as { kind: string; status: string; shot: string; at: string }[];

  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
  const report = {
    elapsedSeconds: elapsed,
    runId,
    presentationId: pres.id,
    pptxExists: fs.existsSync(pres.pptxPath),
    pptxBytes: fs.statSync(pres.pptxPath).size,
    modelPath: pres.modelPath,
    captures: caps.map((c) => ({
      kind: c.kind,
      status: c.status,
      screenshotExists: c.shot ? fs.existsSync(c.shot) : false,
      screenshotBytes: c.shot && fs.existsSync(c.shot) ? fs.statSync(c.shot).size : 0,
      collectedAt: c.at,
    })),
    artifactRoot: getArtifactRoot(),
  };

  const outDir = path.join(process.cwd(), "docs", "verification");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `e2e-report-${runId.slice(0, 8)}.json`);
  fs.writeFileSync(outFile, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  console.log("Wrote", outFile);
  closeDb();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});