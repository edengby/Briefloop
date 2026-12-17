import { describe, expect, it } from "vitest";
import { parseStorageDateTime } from "@/lib/storage-datetime";
import { formatBriefingHistoryLine } from "@/lib/time-display";

describe("parseStorageDateTime", () => {
  it("treats SQLite UTC strings as UTC", () => {
    const d = parseStorageDateTime("2026-12-17 07:37:10");
    expect(d.toISOString()).toBe("2026-12-17T07:37:10.000Z");
  });

  it("parses ISO strings", () => {
    expect(parseStorageDateTime("2026-12-17T07:36:39.504Z").toISOString()).toBe(
      "2026-12-17T07:36:39.504Z",
    );
  });
});

describe("formatBriefingHistoryLine", () => {
  it("uses the same local offset as slide capture labels", () => {
    const iso = "2026-12-17T07:36:39.504Z";
    const line = formatBriefingHistoryLine(iso, "Asia/Jerusalem");
    expect(line).toMatch(/9:36/);
  });
});