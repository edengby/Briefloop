"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import type { DeckFinding, SlideDefinition } from "@/src/presentation/slide-model";
import type { PricingComparisonRow } from "@/src/core/pricing-comparison";
import type { PricingChange } from "@/src/core/compare";
import { formatBriefingDate, cn } from "@/lib/utils";
import { useDisplayTimeZone } from "@/lib/use-display-timezone";

export type EvidencePayload =
  | { mode: "summary"; findings: DeckFinding[] }
  | { mode: "pricing"; slide: Extract<SlideDefinition, { type: "competitor" }> }
  | {
      mode: "pricing-row";
      slide: Extract<SlideDefinition, { type: "competitor" }>;
      row: PricingComparisonRow;
      focus: "current" | "previous";
    };

function describeChange(c: PricingChange): string {
  if (c.kind === "price_change") {
    return `${c.planName}: ${c.previous.currency} ${c.previous.amount}/${c.previous.interval} → ${c.current.currency} ${c.current.amount}/${c.current.interval} (${c.direction})`;
  }
  if (c.kind === "plan_added") return `Plan added: ${c.planName}`;
  if (c.kind === "plan_removed") return `Plan removed: ${c.planName}`;
  return `${c.planName}: billing interval ${c.previous} → ${c.current}`;
}

export function EvidenceDrawer({
  open,
  payload,
  onClose,
}: {
  open: boolean;
  payload: EvidencePayload | null;
  onClose: () => void;
}) {
  const displayTimeZone = useDisplayTimeZone();
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !payload) return null;

  return (
    <>
      <button
        type="button"
        className="fixed inset-0 z-40 bg-foreground/10"
        aria-label="Close evidence panel"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[400px] flex-col border-l border-border bg-surface shadow-sm"
      >
        <header className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 id={titleId} className="text-sm font-semibold">
            Evidence details
          </h2>
          <button
            ref={closeRef}
            type="button"
            className="rounded p-1 text-muted hover:bg-sidebar"
            onClick={onClose}
            aria-label="Close evidence"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-4 text-sm space-y-4">
          {payload.mode === "summary"
            ? payload.findings.map((f, i) => (
                <section key={i} className="rounded-md border border-border p-3">
                  <div className="font-medium">{f.competitorName}</div>
                  <p className="mt-1 text-muted">{describeChange(f.change)}</p>
                  {f.why ? <p className="mt-2 text-xs text-muted">{f.why}</p> : null}
                  {f.action ? (
                    <p className="mt-2 text-xs">
                      <span className="font-medium">Recommendation:</span> {f.action}
                    </p>
                  ) : null}
                  {typeof f.confidence === "number" ? (
                    <p className="mt-1 text-xs text-muted">Confidence: {f.confidence}</p>
                  ) : null}
                  {f.sourceUrl ? (
                    <a
                      href={f.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 block text-xs text-link break-all hover:underline"
                    >
                      {f.sourceUrl}
                    </a>
                  ) : null}
                </section>
              ))
            : null}
          {payload.mode === "pricing-row" ? (
            <>
              <div>
                <p className="text-xs text-muted">Plan</p>
                <p className="font-medium">{payload.row.planName}</p>
              </div>
              <div>
                <p className="text-xs text-muted">
                  {payload.focus === "previous" ? "Previous observation" : "Current capture"}
                </p>
                <p>
                  {formatBriefingDate(
                    payload.focus === "previous" && payload.row.previousObservedAt
                      ? payload.row.previousObservedAt
                      : payload.row.currentObservedAt,
                    displayTimeZone,
                  )}
                </p>
              </div>
              <section className="rounded-md border border-border bg-sidebar p-3 space-y-2">
                <p className="text-xs font-semibold text-foreground">
                  {payload.focus === "previous"
                    ? payload.row.previousCitationLabel ?? "Captured citation"
                    : payload.row.currentCitationLabel ?? "Captured citation"}
                </p>
                <p className="text-[11px] text-muted">
                  Cross-check between extracted price and the anchored Firecrawl/capture text.
                </p>
                {(payload.focus === "previous"
                  ? payload.row.previousCaptureCitation
                  : payload.row.currentCaptureCitation) ? (
                  <blockquote className="border-l-2 border-link pl-2 text-xs whitespace-pre-wrap text-foreground">
                    {payload.focus === "previous"
                      ? payload.row.previousCaptureCitation
                      : payload.row.currentCaptureCitation}
                  </blockquote>
                ) : (
                  <p className="text-xs text-muted">No anchored capture excerpt for this row.</p>
                )}
                {(payload.focus === "previous"
                  ? payload.row.previousEvidenceSnippet
                  : payload.row.evidenceSnippet) ? (
                  <div>
                    <p className="text-[11px] font-medium text-muted">Model evidence quote</p>
                    <p className="mt-1 text-xs whitespace-pre-wrap">
                      {payload.focus === "previous"
                        ? payload.row.previousEvidenceSnippet
                        : payload.row.evidenceSnippet}
                    </p>
                  </div>
                ) : null}
              </section>
              <div>
                <p className="text-xs text-muted">Firecrawl resolved URL</p>
                <a
                  href={
                    (payload.focus === "previous"
                      ? payload.row.previousFirecrawlFinalUrl
                      : payload.row.currentFirecrawlFinalUrl) ||
                    (payload.focus === "previous" && payload.row.previousSourceUrl
                      ? payload.row.previousSourceUrl
                      : payload.row.currentSourceUrl)
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-link break-all hover:underline text-xs"
                >
                  {(payload.focus === "previous"
                    ? payload.row.previousFirecrawlFinalUrl
                    : payload.row.currentFirecrawlFinalUrl) ||
                    (payload.focus === "previous" && payload.row.previousSourceUrl) ||
                    payload.row.currentSourceUrl}
                </a>
              </div>
              <p className="text-xs text-muted">
                Capture ID:{" "}
                {payload.focus === "previous" && payload.row.previousCaptureId
                  ? payload.row.previousCaptureId
                  : payload.row.currentCaptureId}
              </p>
            </>
          ) : null}
          {payload.mode === "pricing" ? (
            <>
              <div>
                <p className="text-xs text-muted">Source</p>
                <a
                  href={payload.slide.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-link break-all hover:underline"
                >
                  {payload.slide.sourceUrl}
                </a>
              </div>
              <div>
                <p className="text-xs text-muted">Captured</p>
                <p>{formatBriefingDate(payload.slide.capturedAt, displayTimeZone)}</p>
              </div>
              <p
                className={cn(
                  "text-xs font-medium",
                  payload.slide.status === "ok"
                    ? "text-success"
                    : payload.slide.status === "stale"
                      ? "text-warning"
                      : "text-error",
                )}
              >
                {payload.slide.status === "ok"
                  ? payload.slide.pricingVerified
                    ? "Verified pricing extracted"
                    : "Capture ok — pricing not verified"
                  : (payload.slide.freshnessLabel ?? payload.slide.status)}
              </p>
              {payload.slide.plans.length === 0 ? (
                <p className="text-muted">No verified plan rows on this capture.</p>
              ) : (
                <ul className="space-y-3">
                  {payload.slide.plans.map((p) => (
                    <li key={p.planKey} className="rounded-md border border-border p-2">
                      <div className="font-medium">
                        {p.planName}: {p.amountText} ({p.interval})
                      </div>
                      {p.evidenceSnippet ? (
                        <p className="mt-1 text-xs text-muted whitespace-pre-wrap">
                          {p.evidenceSnippet}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : null}
        </div>
      </aside>
    </>
  );
}