import { parseStorageDateTime } from "@/lib/storage-datetime";

function parseBriefingInstant(isoOrStorage: string): Date {
  return parseStorageDateTime(isoOrStorage);
}

/** Date + time in the viewer's locale and timezone (sidebar, slides, evidence). */
export function formatBriefingDateTime(
  isoOrStorage: string,
  timeZone: string,
): string {
  const d = parseBriefingInstant(isoOrStorage);
  if (Number.isNaN(d.getTime())) return isoOrStorage;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(d);
}

/** Sidebar secondary line — same clock as `formatBriefingDateTime`. */
export function formatBriefingHistoryLine(
  isoOrStorage: string,
  timeZone: string,
): string {
  const d = parseBriefingInstant(isoOrStorage);
  if (Number.isNaN(d.getTime())) return isoOrStorage;
  const date = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone,
  }).format(d);
  const time = new Intl.DateTimeFormat(undefined, {
    timeStyle: "short",
    timeZone,
  }).format(d);
  return `${date} · ${time}`;
}