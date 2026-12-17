import { randomUUID } from "node:crypto";
import { getDb } from "@/src/storage/db";
import { enqueueRun } from "@/src/worker/queue";
import { logRunEvent } from "@/src/storage/run-log";
import { isScheduleDue, zonedParts } from "@/src/core/schedule-calc";
import type { Settings } from "@/src/core/settings-types";
import { isDemoSchedulingActive, readScheduleDemoMode } from "@/src/worker/schedule-demo-env";
import {
  isMonitoringSlotDue,
  monitoringSlotKey,
  type MonitoringSlotIndex,
} from "@/src/core/monitoring-schedule-calc";
import { loadMonitoringSettings } from "@/src/storage/monitoring-store";
import { renewSchedulerLeadership } from "@/src/worker/scheduler-leadership";
import { touchProcessHeartbeat } from "@/src/runtime/process-heartbeat";
import { reconcileInFlightRuns } from "@/src/worker/reconcile-runs";

type DbSettings = {
  timezone: string;
  schedule_weekday: number;
  schedule_hour: number;
  schedule_minute: number;
  schedule_enabled: number;
};

function toSettings(row: DbSettings): Settings {
  return {
    timezone: row.timezone,
    scheduleWeekday: row.schedule_weekday,
    scheduleHour: row.schedule_hour,
    scheduleMinute: row.schedule_minute,
    scheduleEnabled: Boolean(row.schedule_enabled),
  };
}

/** Monday=1 … Sunday=7 (SQLite convention matches PRD weekday). */
export function slotKeyFor(date: Date, settings: Settings): string {
  const p = zonedParts(date, settings.timezone);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}T${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}:${settings.timezone}`;
}

export function isDueNow(now: Date, settings: Settings): boolean {
  const demoMode = readScheduleDemoMode();
  if (isDemoSchedulingActive(demoMode)) {
    const boot = process.env.BRIEFLOOP_SCHEDULER_BOOT_AT;
    if (!boot) return false;
    const target = new Date(boot).getTime() + demoMode.minutes * 60_000;
    return now.getTime() >= target && now.getTime() < target + 60_000;
  }
  return isScheduleDue(now, settings);
}

export function maybeEnqueueMonitoringRun(now = new Date()): string | null {
  const db = getDb();
  const monitoring = loadMonitoringSettings(db);
  if (!monitoring.monitoringEnabled) return null;

  for (const slot of [1, 2] as MonitoringSlotIndex[]) {
    if (!isMonitoringSlotDue(now, monitoring, slot)) continue;

    const slotKey = monitoringSlotKey(now, monitoring, slot);
    const existing = db
      .prepare(`SELECT run_id FROM monitoring_executions WHERE slot_key = ?`)
      .get(slotKey);
    if (existing) continue;

    const runId = randomUUID();
    db.prepare(
      `INSERT INTO runs (id, trigger, mode, status, frozen_config_json, scheduled_slot_key)
       VALUES (?, 'monitoring', 'live', 'queued', ?, ?)`,
    ).run(runId, JSON.stringify({ monitoring: true }), slotKey);

    db.prepare(
      `INSERT INTO monitoring_executions (slot_key, run_id, due_at) VALUES (?, ?, ?)`,
    ).run(slotKey, runId, now.toISOString());

    enqueueRun(runId);
    logRunEvent(runId, "info", "Monitoring run enqueued", { slotKey });
    return runId;
  }
  return null;
}

export function maybeEnqueueScheduledRun(now = new Date()): string | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT timezone, schedule_weekday, schedule_hour, schedule_minute, schedule_enabled FROM workspace_settings WHERE id = 1`,
    )
    .get() as DbSettings;
  const settings = toSettings(row);

  if (!isDueNow(now, settings)) return null;

  const demoMode = readScheduleDemoMode();
  const slotKey = isDemoSchedulingActive(demoMode)
    ? `demo-${slotKeyFor(now, settings)}`
    : slotKeyFor(now, settings);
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

let lastStandbyLogAt = 0;

export async function schedulerLoop(): Promise<void> {
  if (!process.env.BRIEFLOOP_SCHEDULER_BOOT_AT) {
    process.env.BRIEFLOOP_SCHEDULER_BOOT_AT = new Date().toISOString();
  }
  for (;;) {
    const now = new Date();
    touchProcessHeartbeat("scheduler");
    try {
      reconcileInFlightRuns(now.getTime());
    } catch {
      /* ignore reconcile errors — worker also reconciles */
    }
    if (renewSchedulerLeadership(now)) {
      maybeEnqueueMonitoringRun(now);
      maybeEnqueueScheduledRun(now);
    } else {
      const t = now.getTime();
      if (t - lastStandbyLogAt > 120_000) {
        console.log("[briefloop:scheduler] standby (another leader holds lease)");
        lastStandbyLogAt = t;
      }
    }
    await new Promise((r) => setTimeout(r, 15_000));
  }
}