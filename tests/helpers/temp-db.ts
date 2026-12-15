import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { closeDb } from "@/src/storage/db";
import { runMigrations } from "@/src/storage/migrate";

export function useTempDb(): { dir: string; cleanup: () => void } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "briefloop-it-"));
  process.env.DATABASE_PATH = path.join(dir, "test.db");
  process.env.ARTIFACT_ROOT = path.join(dir, "artifacts");
  closeDb();
  runMigrations();
  return {
    dir,
    cleanup: () => {
      closeDb();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}