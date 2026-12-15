import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { latestScheduledBaselineRunId } from "@/src/core/baseline";
import { getDb } from "@/src/storage/db";
import { useTempDb } from "../helpers/temp-db";

describe("weekly baseline isolation", () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
  });

  function insertScheduled(
    id: string,
    opts: {
      slotKey?: string | null;
      mode?: string;
      frozen?: string;
      offset?: string;
    },
  ): void {
    const db = getDb();
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, scheduled_slot_key, frozen_config_json, queued_at, completed_at)
       VALUES (?, 'scheduled', ?, 'completed', ?, ?, datetime('now', ?), datetime('now'))`,
    ).run(
      id,
      opts.mode ?? "live",
      opts.slotKey ?? "2026-12-01T07:00:Asia/Jerusalem",
      opts.frozen ?? JSON.stringify({ competitors: [] }),
      opts.offset ?? "-7 days",
    );
  }

  it("excludes demo scheduler runs from baseline", () => {
    ({ cleanup } = useTempDb());
    const weekly = randomUUID();
    const demo = randomUUID();
    insertScheduled(weekly, { slotKey: "2026-12-01T07:00:Asia/Jerusalem", offset: "-7 days" });
    insertScheduled(demo, { slotKey: "demo-2026-12-15T07:00:Asia/Jerusalem", offset: "-1 hours" });
    expect(latestScheduledBaselineRunId(getDb())).toBe(weekly);
  });

  it("excludes replay-mode runs from baseline", () => {
    ({ cleanup } = useTempDb());
    const weekly = randomUUID();
    const replay = randomUUID();
    insertScheduled(weekly, {});
    insertScheduled(replay, { mode: "replay", offset: "-1 hours" });
    expect(latestScheduledBaselineRunId(getDb())).toBe(weekly);
  });

  it("excludes e2e-tagged runs from baseline", () => {
    ({ cleanup } = useTempDb());
    const weekly = randomUUID();
    const e2e = randomUUID();
    insertScheduled(weekly, {});
    insertScheduled(e2e, {
      frozen: JSON.stringify({ e2e: true }),
      offset: "-30 minutes",
    });
    expect(latestScheduledBaselineRunId(getDb())).toBe(weekly);
  });
});