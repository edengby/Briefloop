import { getDb } from "@/src/storage/db";

export function getLatestPresentationId(): string | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT p.id AS id FROM presentations p
       JOIN runs r ON r.id = p.run_id
       WHERE p.deleted_at IS NULL
         AND p.slide_model_path IS NOT NULL
         AND r.status IN ('completed', 'partial')
       ORDER BY datetime(COALESCE(p.created_at, r.completed_at)) DESC
       LIMIT 1`,
    )
    .get() as { id: string } | undefined;
  return row?.id ?? null;
}