import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/src/storage/db";
import { runMigrations } from "@/src/storage/migrate";

describe("competitor seed", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mb-seed-"));
    process.env.DATABASE_PATH = path.join(tmpDir, "test.db");
    process.env.ARTIFACT_ROOT = path.join(tmpDir, "artifacts");
    closeDb();
    runMigrations();
  });

  afterEach(() => {
    closeDb();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("includes bolt competitor after migration 2", () => {
    const row = getDb()
      .prepare(`SELECT id FROM competitors WHERE id = 'bolt'`)
      .get() as { id: string } | undefined;
    expect(row?.id).toBe("bolt");
  });

  it("includes all three competitors after migration 3", () => {
    const ids = getDb()
      .prepare(`SELECT id FROM competitors WHERE active = 1 ORDER BY id`)
      .all() as { id: string }[];
    expect(ids.map((r) => r.id).sort()).toEqual(["bolt", "lovable", "replit"]);
  });
});