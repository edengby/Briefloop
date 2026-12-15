import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { latestScheduledBaselineRunId } from "@/src/core/baseline";
import { getDb } from "@/src/storage/db";
import { useTempDb } from "../helpers/temp-db";

describe("scheduled baseline selection (T05/T07 PRD)", () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
  });

  it("manual run does not become scheduled baseline", () => {
    ({ cleanup } = useTempDb());
    const db = getDb();
    const scheduledA = randomUUID();
    const manualM = randomUUID();
    const scheduledB = randomUUID();
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, queued_at) VALUES (?, 'scheduled', 'live', 'completed', datetime('now', '-2 hours'))`,
    ).run(scheduledA);
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, queued_at) VALUES (?, 'manual', 'live', 'completed', datetime('now', '-1 hours'))`,
    ).run(manualM);
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, queued_at) VALUES (?, 'scheduled', 'live', 'completed', datetime('now', '-30 minutes'))`,
    ).run(scheduledB);
    const bQueued = (
      db.prepare(`SELECT queued_at FROM runs WHERE id = ?`).get(scheduledB) as {
        queued_at: string;
      }
    ).queued_at;
    const baselineForB = latestScheduledBaselineRunId(db, bQueued);
    expect(baselineForB).toBe(scheduledA);
    expect(baselineForB).not.toBe(manualM);
  });

  it("missing prior scheduled slot yields null baseline (T06)", () => {
    ({ cleanup } = useTempDb());
    const db = getDb();
    expect(latestScheduledBaselineRunId(db)).toBeNull();
  });
});