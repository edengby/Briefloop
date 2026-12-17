import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assertPersistentStorageConfigured } from "@/src/runtime/persistent-storage";
import { closeDb, ensureArtifactRoot, getDb } from "./db";

const MIGRATION_VERSION = 9;

const MIGRATION_FILES: Record<number, string> = {
  1: "001_initial.sql",
  2: "002_m2_slice.sql",
  3: "003_competitors_m3.sql",
  4: "004_release.sql",
  5: "005_capture_verification.sql",
  6: "006_continuous_monitoring.sql",
  7: "007_run_cancel.sql",
  8: "008_scheduler_leadership.sql",
  9: "009_process_heartbeats.sql",
};

function migrationsDir(): string {
  return path.join(path.dirname(fileURLToPath(import.meta.url)), "migrations");
}

export function runMigrations(): void {
  assertPersistentStorageConfigured();
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const row = db.prepare("SELECT MAX(version) AS v FROM schema_migrations").get() as {
    v: number | null;
  };
  const current = row.v ?? 0;

  for (let v = current + 1; v <= MIGRATION_VERSION; v++) {
    const file = MIGRATION_FILES[v];
    if (!file) throw new Error(`Missing migration file for version ${v}`);
    const sqlPath = path.join(migrationsDir(), file);
    const sql = fs.readFileSync(sqlPath, "utf8");
    db.exec(sql);
    db.prepare("INSERT OR REPLACE INTO schema_migrations (version) VALUES (?)").run(v);
  }

  ensureArtifactRoot();
}

const isMain =
  process.argv[1]?.includes("migrate") ||
  process.argv[1]?.replace(/\\/g, "/").endsWith("src/storage/migrate.ts");

if (isMain) {
  runMigrations();
  closeDb();
  console.log("Migrations applied.");
}