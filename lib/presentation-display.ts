import { formatBriefingHistoryLine } from "@/lib/time-display";
import { parseStorageDateTime } from "@/lib/storage-datetime";

/** Filesystem-safe PPTX name using briefing generation time (UTC). */
export function briefingPptxDownloadFilename(
  title: string,
  generatedAtStorage: string,
): string {
  const d = parseStorageDateTime(generatedAtStorage);
  let stamp = "undated";
  if (!Number.isNaN(d.getTime())) {
    const pad = (n: number) => String(n).padStart(2, "0");
    stamp = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}_${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`;
  }
  const slug =
    title
      .replace(/[^a-z0-9-_]+/gi, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 72) || "Briefing";
  return `Briefloop_${slug}_${stamp}.pptx`;
}

export function presentationListTitle(opts: {
  title: string;
  hasDeck: boolean;
  status: string;
}): string {
  if (!opts.hasDeck) {
    if (opts.status === "failed") return "Briefing failed";
    if (opts.status === "queued" || opts.status === "running") return "Generating briefing…";
  }
  return opts.title;
}

/** Sidebar primary line — does not mutate stored presentation titles. */
export function historyEntryPrimary(kind: string): string {
  return kind === "scheduled" ? "Weekly briefing" : "Manual briefing";
}

export function historyEntrySecondary(
  createdAtIso: string,
  displayTimeZone: string,
): string {
  return formatBriefingHistoryLine(createdAtIso, displayTimeZone);
}

export function generationStepLabel(
  status: string,
): "Waiting" | "Collecting" | "Verifying" | "Collected" | "Verified" {
  if (status === "verified") return "Verified";
  if (status === "collected" || status === "done") return "Collected";
  if (status === "collecting") return "Collecting";
  if (status === "extracting") return "Verifying";
  return "Waiting";
}

export function captureUnavailableLabel(
  status: string,
  freshnessLabel?: string,
): string {
  if (freshnessLabel) return freshnessLabel;
  if (status === "unavailable") return "Source unavailable — no verified fallback";
  if (status === "stale") return "Stale fallback capture";
  if (status === "failed") return "Capture failed";
  return "Screenshot unavailable";
}

export function captureDiagnosticNote(
  status: string,
  freshnessLabel?: string,
): string | null {
  const blob = `${status} ${freshnessLabel ?? ""}`.toLowerCase();
  if (blob.includes("challenge") || blob.includes("blocked") || blob.includes("cloudflare")) {
    return "Diagnostic capture: page may be a block or challenge screen — not verified competitor content.";
  }
  if (status === "failed" || status === "unavailable") {
    return "This capture is not verified competitor marketing content.";
  }
  return null;
}