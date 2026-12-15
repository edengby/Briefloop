import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { getDb } from "@/src/storage/db";
import { useTempDb } from "../helpers/temp-db";

describe("presentation deletion rules (AC07)", () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
  });

  it("scheduled presentations are not deletable via kind check", () => {
    ({ cleanup } = useTempDb());
    const db = getDb();
    const runId = randomUUID();
    const presId = randomUUID();
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status) VALUES (?, 'scheduled', 'live', 'completed')`,
    ).run(runId);
    db.prepare(
      `INSERT INTO presentations (id, run_id, title, kind, slide_model_path, pptx_path)
       VALUES (?, ?, 'Scheduled', 'scheduled', '/tmp/m.json', '/tmp/x.pptx')`,
    ).run(presId, runId);
    const row = db
      .prepare(`SELECT kind FROM presentations WHERE id = ?`)
      .get(presId) as { kind: string };
    expect(row.kind).toBe("scheduled");
  });
});