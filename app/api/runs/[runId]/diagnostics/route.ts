import { NextResponse } from "next/server";
import { isAuthenticated } from "@/src/lib/auth";
import { getDb } from "@/src/storage/db";

/** Authenticated pricing extraction diagnostics for debugging production runs. */
export async function GET(
  _request: Request,
  context: { params: Promise<{ runId: string }> },
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { runId } = await context.params;
  const db = getDb();
  const run = db
    .prepare(
      `SELECT id, status, trigger, queued_at AS queuedAt, started_at AS startedAt,
              completed_at AS completedAt, error_summary AS errorSummary, progress_json AS progressJson
       FROM runs WHERE id = ?`,
    )
    .get(runId) as Record<string, unknown> | undefined;

  if (!run) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const events = db
    .prepare(
      `SELECT level, message, detail_json AS detailJson, created_at AS createdAt
       FROM run_events WHERE run_id = ?
       AND (
         message LIKE 'Pricing extraction:%'
         OR message LIKE 'No verified pricing%'
         OR message = 'Run failed (reconcile)'
       )
       ORDER BY rowid ASC`,
    )
    .all(runId) as { level: string; message: string; detailJson: string | null; createdAt: string }[];

  const pricingExtractions = events.map((e) => ({
    level: e.level,
    message: e.message,
    createdAt: e.createdAt,
    detail: e.detailJson ? JSON.parse(e.detailJson) : null,
  }));

  return NextResponse.json({ run, pricingExtractions });
}