/**
 * SQLite `datetime('now')` values are UTC but stored as `YYYY-MM-DD HH:MM:SS` without a offset.
 * Browsers parse that form as local time — normalize to UTC before UI formatting.
 */
export function parseStorageDateTime(value: string): Date {
  const trimmed = value.trim();
  if (!trimmed) return new Date(NaN);
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    return new Date(trimmed);
  }
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(trimmed)) {
    return new Date(trimmed.replace(" ", "T") + "Z");
  }
  return new Date(trimmed);
}

export function toIsoUtcFromStorage(value: string): string {
  const d = parseStorageDateTime(value);
  return Number.isNaN(d.getTime()) ? value : d.toISOString();
}