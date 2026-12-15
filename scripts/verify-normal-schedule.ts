#!/usr/bin/env tsx
/**
 * Unattended weekly schedule verification (no BRIEFLOOP_SCHEDULE_DEMO_MINUTES).
 * Uses workspace_settings + maybeEnqueueScheduledRun at a synthetic "due" instant.
 * For full stack proof, run against an isolated docker compose project.
 */
import fs from "node:fs";
import path from "node:path";
import { maybeEnqueueScheduledRun } from "@/src/worker/scheduler";
import { getDb } from "@/src/storage/db";
import { zonedParts } from "@/src/core/schedule-calc";

async function main(): Promise<void> {
  const tz = "Asia/Jerusalem";
  const dueAt = new Date();
  const p = zonedParts(dueAt, tz);
  const slot = { weekday: p.weekday, hour: p.hour, minute: p.minute };
  const db = getDb();
  db.prepare(
    `UPDATE workspace_settings SET timezone = ?, schedule_weekday = ?, schedule_hour = ?, schedule_minute = ?, schedule_enabled = 1 WHERE id = 1`,
  ).run(tz, slot.weekday, slot.hour, slot.minute);

  delete process.env.BRIEFLOOP_SCHEDULE_DEMO_MINUTES;
  const runId = maybeEnqueueScheduledRun(dueAt);
  const outDir = path.join(process.cwd(), "docs/verification");
  fs.mkdirSync(outDir, { recursive: true });
  const evidence = {
    method: "maybeEnqueueScheduledRun at due instant (weekly settings, no demo env)",
    dueAt: dueAt.toISOString(),
    settings: { ...slot, timezone: tz },
    enqueuedRunId: runId,
    scheduledExecution: runId
      ? db.prepare(`SELECT slot_key, due_at FROM scheduled_executions WHERE run_id = ?`).get(runId)
      : null,
  };
  const outFile = path.join(outDir, `normal-schedule-verify-${new Date().toISOString().slice(0, 10)}.json`);
  fs.writeFileSync(outFile, JSON.stringify(evidence, null, 2));
  console.log("Wrote", outFile);

  db.prepare(
    `UPDATE workspace_settings SET schedule_weekday = 1, schedule_hour = 7, schedule_minute = 0, schedule_enabled = 1, timezone = 'Asia/Jerusalem' WHERE id = 1`,
  ).run();
}

void main();