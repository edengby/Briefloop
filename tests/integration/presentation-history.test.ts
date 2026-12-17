import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { getDb } from "@/src/storage/db";
import { useTempDb } from "../helpers/temp-db";

const HISTORY_SQL = `SELECT
     COALESCE(p.id, r.id) AS id,
     r.id AS runId,
     p.id IS NOT NULL AS hasDeck
   FROM runs r
   LEFT JOIN presentations p ON p.run_id = r.id AND p.deleted_at IS NULL
   WHERE r.trigger IN ('manual', 'scheduled')
   ORDER BY r.queued_at DESC`;

describe("briefing history persistence", () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
  });

  it("keeps multiple completed briefings in the history query", () => {
    ({ cleanup } = useTempDb());
    const db = getDb();

    const runA = randomUUID();
    const runB = randomUUID();
    const presA = randomUUID();
    const presB = randomUUID();

    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, queued_at) VALUES (?, 'manual', 'live', 'completed', datetime('now', '-2 days'))`,
    ).run(runA);
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, queued_at) VALUES (?, 'scheduled', 'live', 'completed', datetime('now', '-1 day'))`,
    ).run(runB);
    db.prepare(
      `INSERT INTO presentations (id, run_id, title, kind, slide_model_path, pptx_path)
       VALUES (?, ?, 'Brief A', 'manual', '/tmp/a.json', '/tmp/a.pptx')`,
    ).run(presA, runA);
    db.prepare(
      `INSERT INTO presentations (id, run_id, title, kind, slide_model_path, pptx_path)
       VALUES (?, ?, 'Brief B', 'scheduled', '/tmp/b.json', '/tmp/b.pptx')`,
    ).run(presB, runB);

    const rows = db.prepare(HISTORY_SQL).all() as { id: string; runId: string; hasDeck: number }[];
    const ids = rows.map((r) => r.id);
    expect(ids).toContain(presA);
    expect(ids).toContain(presB);
    expect(rows.filter((r) => r.hasDeck).length).toBeGreaterThanOrEqual(2);
  });

  it("does not hide completed briefings when a newer run is queued", () => {
    ({ cleanup } = useTempDb());
    const db = getDb();
    const completedRun = randomUUID();
    const queuedRun = randomUUID();
    const presId = randomUUID();

    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, queued_at) VALUES (?, 'manual', 'live', 'completed', datetime('now', '-1 hour'))`,
    ).run(completedRun);
    db.prepare(
      `INSERT INTO presentations (id, run_id, title, kind, slide_model_path, pptx_path)
       VALUES (?, ?, 'Older', 'manual', '/tmp/o.json', '/tmp/o.pptx')`,
    ).run(presId, completedRun);
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, queued_at) VALUES (?, 'manual', 'live', 'queued', datetime('now'))`,
    ).run(queuedRun);

    const rows = db.prepare(HISTORY_SQL).all() as { id: string }[];
    expect(rows.map((r) => r.id)).toContain(presId);
    expect(rows.length).toBeGreaterThanOrEqual(2);
  });
});