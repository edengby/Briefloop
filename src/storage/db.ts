import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

let dbInstance: Database.Database | null = null;

export function getDatabasePath(): string {
  return process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "monday-brief.db");
}

export function getArtifactRoot(): string {
  return process.env.ARTIFACT_ROOT ?? path.join(process.cwd(), "data", "artifacts");
}

export function getDb(): Database.Database {
  if (dbInstance) return dbInstance;
  const dbPath = getDatabasePath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("busy_timeout = 5000");
  db.pragma("foreign_keys = ON");
  dbInstance = db;
  return db;
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

export function ensureArtifactRoot(): string {
  const root = getArtifactRoot();
  fs.mkdirSync(root, { recursive: true });
  return root;
}