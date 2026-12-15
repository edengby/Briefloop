import { randomUUID } from "node:crypto";
import { getDb } from "@/src/storage/db";
import { enqueueRun } from "@/src/worker/queue";
import { logRunEvent } from "@/src/storage/run-log";

type Settings = {
  timezone: string;
  schedule_weekday: number;
  schedule_hour: number;
  schedule_minute: number;
  schedule_enabled: number;
};

/** Monday=1 … Sunday=7 (SQLite convention matches PRD weekday). */
export function slotKeyFor(date: Date, settings: Settings): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: settings.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(date).map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${settings.timezone}`;
}

export function isDueNow(now: Date, settings: Settings): boolean {
  if (!settings.schedule_enabled) return false;
  const local = new Intl.DateTimeFormat("en-US", {
    timeZone: settings.timezone,
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  }).formatToParts(now);
  const wd = local.find((p) => p.type === "weekday")?.value;
  const hour = Number(local.find((p) => p.type === "hour")?.value);
  const minute = Number(local.find((p) => p.type === "minute")?.value);
  const weekdayMap: Record<string, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
  };
  const dow = weekdayMap[wd ?? ""] ?? 0;
  return (
    dow === settings.schedule_weekday &&
    hour === settings.schedule_hour &&
    minute === settings.schedule_minute
  );
}

export function maybeEnqueueScheduledRun(now = new Date()): string | null {
  const db = getDb();
  const settings = db
    .prepare(
      `SELECT timezone, schedule_weekday, schedule_hour, schedule_minute, schedule_enabled FROM workspace_settings WHERE id = 1`,
    )
    .get() as Settings;

  const demoMin = Number(process.env.BRIEFLOOP_SCHEDULE_DEMO_MINUTES ?? "0");
  let due = isDueNow(now, settings);
  if (demoMin > 0) {
    const boot = process.env.BRIEFLOOP_SCHEDULER_BOOT_AT;
    if (boot) {
      const bootAt = new Date(boot).getTime();
      const target = bootAt + demoMin * 60_000;
      due = now.getTime() >= target && now.getTime() < target + 60_000;
    }
  }

  if (!due) return null;

  const slotKey = demoMin > 0 ? `demo-${slotKeyFor(now, settings)}` : slotKeyFor(now, settings);
  const existing = db
    .prepare(`SELECT run_id FROM scheduled_executions WHERE slot_key = ?`)
    .get(slotKey);
  if (existing) return null;

  const runId = randomUUID();
  db.prepare(
    `INSERT INTO runs (id, trigger, mode, status, frozen_config_json, scheduled_slot_key)
     VALUES (?, 'scheduled', 'live', 'queued', ?, ?)`,
  ).run(runId, JSON.stringify({ competitors: ["lovable", "replit", "bolt"] }), slotKey);

  db.prepare(
    `INSERT INTO scheduled_executions (slot_key, run_id, due_at) VALUES (?, ?, ?)`,
  ).run(slotKey, runId, now.toISOString());

  enqueueRun(runId);
  logRunEvent(runId, "info", "Scheduled run enqueued", { slotKey });
  return runId;
}

export async function schedulerLoop(): Promise<void> {
  if (!process.env.BRIEFLOOP_SCHEDULER_BOOT_AT) {
    process.env.BRIEFLOOP_SCHEDULER_BOOT_AT = new Date().toISOString();
  }
  for (;;) {
    maybeEnqueueScheduledRun(new Date());
    await new Promise((r) => setTimeout(r, 15_000));
  }
}