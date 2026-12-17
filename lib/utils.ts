import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { formatBriefingDateTime } from "@/lib/time-display";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Prefer `formatBriefingDateTime(iso, useDisplayTimeZone())` in client components. */
export function formatBriefingDate(iso: string, timeZone?: string): string {
  const tz =
    timeZone ??
    (typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : "UTC");
  return formatBriefingDateTime(iso, tz);
}

export function formatSidebarDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}