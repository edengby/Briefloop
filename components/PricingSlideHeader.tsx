"use client";

import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SlideDefinition } from "@/src/presentation/slide-model";
import type { EvidencePayload } from "@/components/EvidenceDrawer";
import { formatBriefingDate } from "@/lib/utils";
import {
  captureDiagnosticNote,
  captureUnavailableLabel,
} from "@/lib/presentation-display";

export function PricingSlideHeader({
  slide,
  sourceLink,
  displayTimeZone,
  onOpenEvidence,
}: {
  slide: Extract<SlideDefinition, { type: "competitor" }>;
  sourceLink: string;
  displayTimeZone: string;
  onOpenEvidence: (p: EvidencePayload) => void;
}) {
  const unavailableLabel = captureUnavailableLabel(slide.status, slide.freshnessLabel);
  const diagnostic = captureDiagnosticNote(slide.status, slide.freshnessLabel);
  const statusParts: string[] = [];
  if (slide.status !== "ok") {
    statusParts.push(unavailableLabel);
  } else if (slide.freshnessLabel) {
    statusParts.push(slide.freshnessLabel);
  }
  if (diagnostic) statusParts.push(diagnostic);
  if (slide.pricingVerified === false && slide.status === "ok") {
    statusParts.push("Extraction unverified");
  }

  return (
    <header className="mx-auto w-full max-w-5xl shrink-0 pb-0.5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            {slide.competitorName} — Pricing
          </h2>
          {statusParts.length > 0 ? (
            <p className="mt-0.5 text-xs text-muted-foreground">{statusParts.join(" · ")}</p>
          ) : null}
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-muted-foreground">
            <span>
              Last checked {formatBriefingDate(slide.capturedAt, displayTimeZone)}
            </span>
            <span aria-hidden>·</span>
            <a
              href={sourceLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 text-link hover:underline"
            >
              Source <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          </p>
        </div>
        <Button
          variant="secondary"
          className="h-8 shrink-0 text-xs"
          onClick={() => onOpenEvidence({ mode: "pricing", slide })}
        >
          View evidence
        </Button>
      </div>
    </header>
  );
}