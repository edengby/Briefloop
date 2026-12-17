import { describe, expect, it } from "vitest";
import {
  isMonitoringSlotDue,
  monitoringSlotKey,
  nextMonitoringRunAt,
} from "@/src/core/monitoring-schedule-calc";

const settings = {
  timezone: "Asia/Jerusalem",
  monitoringEnabled: true,
  monitoringHour1: 7,
  monitoringMinute1: 0,
  monitoringHour2: 19,
  monitoringMinute2: 0,
  lastMonitoringRunAt: null,
};

describe("monitoring-schedule-calc", () => {
  it("detects morning slot due", () => {
    const now = new Date("2026-12-17T05:00:00.000Z"); // 07:00 IST in winter ~ UTC+2
    expect(isMonitoringSlotDue(now, settings, 1)).toBe(true);
  });

  it("builds stable slot keys", () => {
    const now = new Date("2026-12-17T05:00:00.000Z");
    const key = monitoringSlotKey(now, settings, 1);
    expect(key).toMatch(/^monitor-\d{4}-\d{2}-\d{2}T07:00:slot1:/);
  });

  it("computes next monitoring run", () => {
    const from = new Date("2026-12-17T04:00:00.000Z");
    const next = nextMonitoringRunAt(from, settings);
    expect(next.getTime()).toBeGreaterThanOrEqual(from.getTime());
  });
});