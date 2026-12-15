import { describe, expect, it } from "vitest";
import { isScheduleDue, nextScheduledRunAt, zonedParts } from "@/src/core/schedule-calc";

describe("schedule-calc", () => {
  it("detects Monday 07:00 Asia/Jerusalem", () => {
    const settings = {
      timezone: "Asia/Jerusalem",
      scheduleWeekday: 1,
      scheduleHour: 7,
      scheduleMinute: 0,
      scheduleEnabled: true,
    };
    const due = new Date("2025-12-15T05:00:00.000Z");
    expect(isScheduleDue(due, settings)).toBe(true);
  });

  it("computes a future scheduled instant", () => {
    const settings = {
      timezone: "Asia/Jerusalem",
      scheduleWeekday: 1,
      scheduleHour: 7,
      scheduleMinute: 0,
      scheduleEnabled: true,
    };
    const from = new Date("2025-12-15T05:30:00.000Z");
    const next = nextScheduledRunAt(from, settings);
    expect(zonedParts(next, settings.timezone).weekday).toBe(1);
  });
});