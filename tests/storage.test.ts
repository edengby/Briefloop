import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { closeDb, ensureArtifactRoot, getArtifactRoot, getDb } from "@/src/storage/db";
import { runMigrations } from "@/src/storage/migrate";

describe("sqlite storage", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "monday-brief-"));
    process.env.DATABASE_PATH = path.join(tmpDir, "test.db");
    process.env.ARTIFACT_ROOT = path.join(tmpDir, "artifacts");
    closeDb();
  });

  afterEach(() => {
    closeDb();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("migrates and creates workspace_settings row", () => {
    runMigrations();
    const db = getDb();
    const row = db
      .prepare("SELECT timezone FROM workspace_settings WHERE id = 1")
      .get() as { timezone: string };
    expect(row.timezone).toBeDefined();
    expect(fs.existsSync(getArtifactRoot())).toBe(true);
    ensureArtifactRoot();
  });
});