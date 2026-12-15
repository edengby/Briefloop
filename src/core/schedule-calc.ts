import type { Settings } from "@/src/core/settings-types";

const WEEKDAY: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

export function zonedParts(date: Date, timeZone: string) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "numeric",
    minute: "numeric",
    weekday: "short",
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    weekday: WEEKDAY[parts.weekday ?? ""] ?? 0,
  };
}

/** Next scheduled instant at or after `from` in workspace timezone. */
export function nextScheduledRunAt(from: Date, settings: Settings): Date {
  const cursor = new Date(from.getTime());
  for (let i = 0; i < 8 * 24 * 60; i++) {
    const p = zonedParts(cursor, settings.timezone);
    if (
      settings.scheduleEnabled &&
      p.weekday === settings.scheduleWeekday &&
      p.hour === settings.scheduleHour &&
      p.minute === settings.scheduleMinute
    ) {
      return new Date(cursor);
    }
    cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);
  }
  throw new Error("Could not compute next schedule within horizon");
}

export function isScheduleDue(now: Date, settings: Settings): boolean {
  const p = zonedParts(now, settings.timezone);
  return (
    Boolean(settings.scheduleEnabled) &&
    p.weekday === settings.scheduleWeekday &&
    p.hour === settings.scheduleHour &&
    p.minute === settings.scheduleMinute
  );
}