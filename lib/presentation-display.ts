import { formatBriefingHistoryLine } from "@/lib/time-display";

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
): "Waiting" | "Collecting" | "Collected" | "Verified" {
  if (status === "verified") return "Verified";
  if (status === "collected" || status === "done") return "Collected";
  if (status === "collecting") return "Collecting";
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