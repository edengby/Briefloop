import { afterEach, describe, expect, it } from "vitest";
import { resolveScheduleDemoMode } from "@/src/worker/schedule-demo-env";
import { maybeEnqueueScheduledRun, slotKeyFor } from "@/src/worker/scheduler";
import { zonedParts } from "@/src/core/schedule-calc";
import { getDb } from "@/src/storage/db";
import { useTempDb } from "./helpers/temp-db";

describe("resolveScheduleDemoMode", () => {
  it("treats missing, empty, and zero as weekly (demo off)", () => {
    expect(resolveScheduleDemoMode(undefined)).toEqual({ kind: "weekly" });
    expect(resolveScheduleDemoMode("")).toEqual({ kind: "weekly" });
    expect(resolveScheduleDemoMode("   ")).toEqual({ kind: "weekly" });
    expect(resolveScheduleDemoMode("0")).toEqual({ kind: "weekly" });
  });

  it("enables demo for positive integers", () => {
    expect(resolveScheduleDemoMode("1")).toEqual({ kind: "demo", minutes: 1 });
    expect(resolveScheduleDemoMode("15")).toEqual({ kind: "demo", minutes: 15 });
  });

  it("marks invalid values explicitly and does not enable demo", () => {
    expect(resolveScheduleDemoMode("-1").kind).toBe("invalid");
    expect(resolveScheduleDemoMode("1.5").kind).toBe("invalid");
    expect(resolveScheduleDemoMode("abc").kind).toBe("invalid");
    expect(resolveScheduleDemoMode("0x2").kind).toBe("invalid");
  });
});

describe("maybeEnqueueScheduledRun demo env wiring", () => {
  let cleanup: () => void;

  afterEach(() => {
    cleanup?.();
    delete process.env.BRIEFLOOP_SCHEDULE_DEMO_MINUTES;
    delete process.env.BRIEFLOOP_SCHEDULER_BOOT_AT;
  });

  function alignSettingsToNow(now: Date, timezone: string): void {
    const p = zonedParts(now, timezone);
    getDb()
      .prepare(
        `UPDATE workspace_settings SET timezone = ?, schedule_weekday = ?, schedule_hour = ?, schedule_minute = ?, schedule_enabled = 1 WHERE id = 1`,
      )
      .run(timezone, p.weekday, p.hour, p.minute);
  }

  it("uses normal slot keys when demo minutes are 0", () => {
    ({ cleanup } = useTempDb());
    process.env.BRIEFLOOP_SCHEDULE_DEMO_MINUTES = "0";
    const now = new Date();
    alignSettingsToNow(now, "Asia/Jerusalem");
    const runId = maybeEnqueueScheduledRun(now);
    expect(runId).toBeTruthy();
    const row = getDb()
      .prepare(`SELECT scheduled_slot_key FROM runs WHERE id = ?`)
      .get(runId) as { scheduled_slot_key: string };
    expect(row.scheduled_slot_key.startsWith("demo-")).toBe(false);
  });

  it("uses normal slot keys when demo env is empty", () => {
    ({ cleanup } = useTempDb());
    process.env.BRIEFLOOP_SCHEDULE_DEMO_MINUTES = "";
    const now = new Date();
    alignSettingsToNow(now, "UTC");
    const runId = maybeEnqueueScheduledRun(now);
    expect(runId).toBeTruthy();
    const row = getDb()
      .prepare(`SELECT scheduled_slot_key FROM runs WHERE id = ?`)
      .get(runId) as { scheduled_slot_key: string };
    expect(row.scheduled_slot_key).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(row.scheduled_slot_key.startsWith("demo-")).toBe(false);
  });

  it("prefixes demo- only for positive demo minutes at due window", () => {
    ({ cleanup } = useTempDb());
    const now = new Date();
    process.env.BRIEFLOOP_SCHEDULER_BOOT_AT = new Date(now.getTime() - 90_000).toISOString();
    process.env.BRIEFLOOP_SCHEDULE_DEMO_MINUTES = "1";
    alignSettingsToNow(now, "Asia/Jerusalem");
    const runId = maybeEnqueueScheduledRun(now);
    expect(runId).toBeTruthy();
    const row = getDb()
      .prepare(`SELECT scheduled_slot_key FROM runs WHERE id = ?`)
      .get(runId) as { scheduled_slot_key: string };
    expect(row.scheduled_slot_key.startsWith("demo-")).toBe(true);
    const settings = getDb()
      .prepare(
        `SELECT timezone, schedule_weekday AS scheduleWeekday, schedule_hour AS scheduleHour, schedule_minute AS scheduleMinute, schedule_enabled AS scheduleEnabled FROM workspace_settings WHERE id=1`,
      )
      .get() as {
      timezone: string;
      scheduleWeekday: number;
      scheduleHour: number;
      scheduleMinute: number;
      scheduleEnabled: number;
    };
    expect(row.scheduled_slot_key).toBe(
      `demo-${slotKeyFor(now, {
        timezone: settings.timezone,
        scheduleWeekday: settings.scheduleWeekday,
        scheduleHour: settings.scheduleHour,
        scheduleMinute: settings.scheduleMinute,
        scheduleEnabled: Boolean(settings.scheduleEnabled),
      })}`,
    );
  });

  it("invalid demo env uses weekly slot shape (no demo prefix)", () => {
    ({ cleanup } = useTempDb());
    process.env.BRIEFLOOP_SCHEDULE_DEMO_MINUTES = "not-a-number";
    const now = new Date();
    alignSettingsToNow(now, "Asia/Jerusalem");
    const runId = maybeEnqueueScheduledRun(now);
    expect(runId).toBeTruthy();
    const row = getDb()
      .prepare(`SELECT scheduled_slot_key FROM runs WHERE id = ?`)
      .get(runId) as { scheduled_slot_key: string };
    expect(row.scheduled_slot_key.startsWith("demo-")).toBe(false);
  });
});