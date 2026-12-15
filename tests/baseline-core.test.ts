import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { latestScheduledBaselineRunId, loadCapturePlansForRun } from "@/src/core/baseline";
import { getDb } from "@/src/storage/db";
import { useTempDb } from "./helpers/temp-db";

describe("baseline helpers", () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
  });

  it("latestScheduledBaselineRunId respects beforeIso cut-off", () => {
    ({ cleanup } = useTempDb());
    const older = randomUUID();
    const newer = randomUUID();
    const db = getDb();
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, scheduled_slot_key, frozen_config_json, queued_at, completed_at)
       VALUES (?, 'scheduled', 'live', 'completed', '2026-11-01T07:00:Asia/Jerusalem', '{}', '2026-11-02T10:00:00Z', '2026-11-02T10:05:00Z')`,
    ).run(older);
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, scheduled_slot_key, frozen_config_json, queued_at, completed_at)
       VALUES (?, 'scheduled', 'live', 'completed', '2026-12-01T07:00:Asia/Jerusalem', '{}', '2026-12-02T10:00:00Z', '2026-12-02T10:05:00Z')`,
    ).run(newer);
    expect(latestScheduledBaselineRunId(db, "2026-12-01T12:00:00Z")).toBe(older);
    expect(latestScheduledBaselineRunId(db)).toBe(newer);
  });

  it("loadCapturePlansForRun returns missing when no capture row", () => {
    ({ cleanup } = useTempDb());
    const runId = randomUUID();
    const db = getDb();
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, queued_at, completed_at)
       VALUES (?, 'manual', 'live', 'completed', datetime('now'), datetime('now'))`,
    ).run(runId);
    const cap = loadCapturePlansForRun(db, runId, "lovable");
    expect(cap.status).toBe("missing");
    expect(cap.plansJson).toBeNull();
  });
});