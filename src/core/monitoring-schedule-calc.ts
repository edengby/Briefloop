import type { MonitoringSettings } from "@/src/core/monitoring-settings";
import { zonedParts } from "@/src/core/schedule-calc";

export type MonitoringSlotIndex = 1 | 2;

function slotTime(settings: MonitoringSettings, slot: MonitoringSlotIndex): {
  hour: number;
  minute: number;
} {
  return slot === 1
    ? { hour: settings.monitoringHour1, minute: settings.monitoringMinute1 }
    : { hour: settings.monitoringHour2, minute: settings.monitoringMinute2 };
}

export function monitoringSlotKey(
  date: Date,
  settings: MonitoringSettings,
  slot: MonitoringSlotIndex,
): string {
  const p = zonedParts(date, settings.timezone);
  const t = slotTime(settings, slot);
  return `monitor-${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}T${String(t.hour).padStart(2, "0")}:${String(t.minute).padStart(2, "0")}:slot${slot}:${settings.timezone}`;
}

export function isMonitoringSlotDue(
  now: Date,
  settings: MonitoringSettings,
  slot: MonitoringSlotIndex,
): boolean {
  if (!settings.monitoringEnabled) return false;
  const p = zonedParts(now, settings.timezone);
  const t = slotTime(settings, slot);
  return p.hour === t.hour && p.minute === t.minute;
}

/** Next monitoring instant at or after `from` (either daily slot). */
export function nextMonitoringRunAt(from: Date, settings: MonitoringSettings): Date {
  if (!settings.monitoringEnabled) {
    throw new Error("Monitoring disabled");
  }
  const cursor = new Date(from.getTime());
  for (let i = 0; i < 48 * 60; i++) {
    for (const slot of [1, 2] as const) {
      const p = zonedParts(cursor, settings.timezone);
      const t = slotTime(settings, slot);
      if (p.hour === t.hour && p.minute === t.minute) {
        return new Date(cursor);
      }
    }
    cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);
  }
  throw new Error("Could not compute next monitoring slot within horizon");
}