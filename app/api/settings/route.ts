import { NextResponse } from "next/server";
import { z } from "zod";
import { isAuthenticated } from "@/src/lib/auth";
import { verifyMutationOrigin } from "@/src/lib/csrf";
import { getDb } from "@/src/storage/db";
import { nextScheduledRunAt } from "@/src/core/schedule-calc";

const PatchSchema = z.object({
  timezone: z.string().min(1).optional(),
  scheduleWeekday: z.number().int().min(1).max(7).optional(),
  scheduleHour: z.number().int().min(0).max(23).optional(),
  scheduleMinute: z.number().int().min(0).max(59).optional(),
  scheduleEnabled: z.boolean().optional(),
});

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getDb();
  const row = db
    .prepare(
      `SELECT timezone, schedule_weekday AS scheduleWeekday, schedule_hour AS scheduleHour,
              schedule_minute AS scheduleMinute, schedule_enabled AS scheduleEnabled
       FROM workspace_settings WHERE id = 1`,
    )
    .get() as {
    timezone: string;
    scheduleWeekday: number;
    scheduleHour: number;
    scheduleMinute: number;
    scheduleEnabled: number;
  };
  let nextScheduledRunAtIso: string | undefined;
  try {
    nextScheduledRunAtIso = nextScheduledRunAt(new Date(), {
      timezone: row.timezone,
      scheduleWeekday: row.scheduleWeekday,
      scheduleHour: row.scheduleHour,
      scheduleMinute: row.scheduleMinute,
      scheduleEnabled: Boolean(row.scheduleEnabled),
    }).toISOString();
  } catch {
    nextScheduledRunAtIso = undefined;
  }
  return NextResponse.json({
    settings: { ...row, nextScheduledRunAt: nextScheduledRunAtIso },
  });
}

export async function PATCH(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!verifyMutationOrigin(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  let body: z.infer<typeof PatchSchema>;
  try {
    body = PatchSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const db = getDb();
  const cur = db
    .prepare(`SELECT * FROM workspace_settings WHERE id = 1`)
    .get() as Record<string, unknown>;
  db.prepare(
    `UPDATE workspace_settings SET
      timezone = ?, schedule_weekday = ?, schedule_hour = ?, schedule_minute = ?,
      schedule_enabled = ?, schedule_revision = schedule_revision + 1, updated_at = datetime('now')
     WHERE id = 1`,
  ).run(
    body.timezone ?? cur.timezone,
    body.scheduleWeekday ?? cur.schedule_weekday,
    body.scheduleHour ?? cur.schedule_hour,
    body.scheduleMinute ?? cur.schedule_minute,
    body.scheduleEnabled === undefined ? cur.schedule_enabled : body.scheduleEnabled ? 1 : 0,
  );
  return GET();
}