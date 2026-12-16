/** How optional BRIEFLOOP_SCHEDULE_DEMO_MINUTES affects the scheduler. */
export type ScheduleDemoMode =
  | { kind: "weekly" }
  | { kind: "demo"; minutes: number }
  | { kind: "invalid"; raw: string };

/**
 * Missing, empty, or "0" → normal weekly schedule (demo disabled).
 * Positive integers → demo mode after boot offset.
 * Other values → invalid (treated as weekly; demo never enabled).
 */
export function resolveScheduleDemoMode(raw: string | undefined): ScheduleDemoMode {
  if (raw === undefined) return { kind: "weekly" };
  const trimmed = raw.trim();
  if (trimmed === "" || trimmed === "0") return { kind: "weekly" };

  if (!/^[1-9]\d*$/.test(trimmed)) {
    return { kind: "invalid", raw };
  }
  return { kind: "demo", minutes: Number(trimmed) };
}

export function isDemoSchedulingActive(mode: ScheduleDemoMode): mode is { kind: "demo"; minutes: number } {
  return mode.kind === "demo";
}

export function readScheduleDemoMode(): ScheduleDemoMode {
  return resolveScheduleDemoMode(process.env.BRIEFLOOP_SCHEDULE_DEMO_MINUTES);
}