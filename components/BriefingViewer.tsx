"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download, ExternalLink } from "lucide-react";
import type { SlideDefinition, SlideModel } from "@/src/presentation/slide-model";
import { CaptureImage } from "@/components/CaptureImage";
import { EvidenceDrawer, type EvidencePayload } from "@/components/EvidenceDrawer";
import { StatusBadge } from "@/components/ui/status-badge";
import { slideLabel, slideShortLabel } from "@/lib/slide-labels";
import { formatBriefingDate, cn } from "@/lib/utils";
import { useDisplayTimeZone } from "@/lib/use-display-timezone";
import { presentationSourceUrl } from "@/lib/source-url";
import { SummarySlideView } from "@/components/SummarySlideView";
import { PricingComparisonTable } from "@/components/PricingComparisonTable";
import { PricingSlideHeader } from "@/components/PricingSlideHeader";
import { PricingCapturePreview } from "@/components/PricingCapturePreview";
import {
  captureDiagnosticNote,
  captureUnavailableLabel,
} from "@/lib/presentation-display";
import { parseBriefingEvidenceHash } from "@/lib/briefing-evidence-link";
import { getComparisonRowsForSlide } from "@/src/core/pricing-comparison";

type Meta = {
  id: string;
  title: string;
  status: string;
  createdAt: string;
  kind: string;
  runId: string;
};

export function BriefingViewer({ presentationId }: { presentationId: string }) {
  const displayTimeZone = useDisplayTimeZone();
  const [model, setModel] = useState<SlideModel | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [index, setIndex] = useState(0);
  const [evidence, setEvidence] = useState<EvidencePayload | null>(null);
  const [lightbox, setLightbox] = useState(false);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    async function load() {
      setLoadState("loading");
      const res = await fetch(`/api/presentations/${presentationId}`);
      if (!res.ok) {
        setLoadState("error");
        return;
      }
      const data = (await res.json()) as {
        model: SlideModel;
        title: string;
        status: string;
        createdAt: string;
        kind: string;
        runId: string;
        id: string;
      };
      setModel(data.model);
      setMeta({
        id: data.id,
        title: data.title,
        status: data.status,
        createdAt: data.createdAt,
        kind: data.kind,
        runId: data.runId,
      });
      setLoadState("ready");
    }
    void load();
  }, [presentationId]);

  useEffect(() => {
    setIndex(0);
  }, [presentationId]);

  useEffect(() => {
    if (!model) return;
    const parsed = parseBriefingEvidenceHash(window.location.hash);
    if (!parsed) return;
    for (let i = 0; i < model.slides.length; i += 1) {
      const s = model.slides[i]!;
      if (s.type !== "competitor" || s.captureKind !== "pricing") continue;
      const rows = getComparisonRowsForSlide(s);
      const row = rows.find((r) => {
        if (r.planKey !== parsed.planKey) return false;
        return parsed.focus === "previous"
          ? r.previousCaptureId === parsed.captureId
          : r.currentCaptureId === parsed.captureId;
      });
      if (row) {
        setIndex(i);
        setEvidence({
          mode: "pricing-row",
          slide: s,
          row,
          focus: parsed.focus,
        });
        break;
      }
    }
  }, [model]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!model || evidence) return;
      if (e.key === "ArrowRight") setIndex((i) => Math.min(model.slides.length - 1, i + 1));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [model, evidence]);

  const slide = model?.slides[index];
  const total = model?.slides.length ?? 0;

  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col transition-[padding]",
        evidence && "max-lg:pr-0 lg:pr-[min(400px,42vw)]",
      )}
    >
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border bg-surface px-6">
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold">{meta?.title ?? "Briefing"}</h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
            {meta ? (
              <span>{formatBriefingDate(meta.createdAt, displayTimeZone)}</span>
            ) : null}
            {meta ? <StatusBadge status={meta.status} /> : null}
            {meta?.kind === "scheduled" ? <span>Weekly</span> : <span>Manual</span>}
          </div>
        </div>
        <DownloadLink id={presentationId} ready={loadState === "ready" && Boolean(model)} />
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background px-6 py-2">
        {loadState === "error" ? (
          <p className="text-sm text-destructive" role="alert">
            Could not load this briefing. Try refreshing or pick another item from the sidebar.
          </p>
        ) : loadState === "loading" || !slide ? (
          <p className="text-sm text-muted-foreground" role="status">
            Loading presentation…
          </p>
        ) : (
          <SlideCanvas
            presentationId={presentationId}
            slide={slide}
            displayTimeZone={displayTimeZone}
            lightbox={lightbox}
            onLightbox={setLightbox}
            onOpenEvidence={setEvidence}
          />
        )}
      </div>

      {model && loadState === "ready" ? (
      <footer className="shrink-0 border-t border-border px-6 py-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          {model.slides.map((s, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIndex(i)}
              className={cn(
                "shrink-0 overflow-hidden rounded-md border text-left",
                i === index ? "border-2 border-accent" : "border border-border",
              )}
              aria-label={slideLabel(s, i)}
            >
              <Thumb presentationId={presentationId} slide={s} />
              <span className="block max-w-[96px] truncate px-1 py-0.5 text-[10px] text-muted">
                {slideShortLabel(s)}
              </span>
            </button>
          ))}
        </div>
        <p className="text-right text-xs text-muted-foreground tabular-nums">
          Slide {index + 1} / {total}
        </p>
      </footer>
      ) : null}

      <EvidenceDrawer open={Boolean(evidence)} payload={evidence} onClose={() => setEvidence(null)} />
      {lightbox && slide && slide.type === "competitor" ? (
        <Lightbox
          src={`/api/presentations/${presentationId}/capture?kind=${slide.captureKind}&competitor=${slide.competitorId}`}
          alt={`${slide.competitorName} ${slide.captureKind}`}
          onClose={() => setLightbox(false)}
        />
      ) : null}
    </div>
  );
}

function DownloadLink({ id, ready }: { id: string; ready: boolean }) {
  if (!ready) {
    return (
      <span className="inline-flex h-9 cursor-not-allowed items-center gap-1.5 rounded-md bg-primary/40 px-3 text-[13px] font-medium text-primary-foreground/80">
        <Download className="h-4 w-4" />
        Download PPTX
      </span>
    );
  }
  return (
    <Link
      href={`/api/presentations/${id}/download`}
      className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-[13px] font-medium text-primary-foreground hover:opacity-90"
    >
      <Download className="h-4 w-4" />
      Download PPTX
    </Link>
  );
}

function Thumb({
  presentationId,
  slide,
}: {
  presentationId: string;
  slide: SlideDefinition;
}) {
  if (slide.type === "summary") {
    return (
      <div className="flex h-14 w-24 items-center justify-center bg-sidebar text-[10px] font-medium">
        Summary
      </div>
    );
  }
  return (
    <CaptureImage
      src={`/api/presentations/${presentationId}/capture?kind=${slide.captureKind}&competitor=${slide.competitorId}`}
      alt=""
      className="h-14 w-24 object-cover object-top bg-sidebar"
      unavailableLabel="Unavailable"
      compact
    />
  );
}

function SlideCanvas({
  presentationId,
  slide,
  displayTimeZone,
  lightbox,
  onLightbox,
  onOpenEvidence,
}: {
  presentationId: string;
  slide: SlideDefinition;
  displayTimeZone: string;
  lightbox: boolean;
  onLightbox: (v: boolean) => void;
  onOpenEvidence: (p: EvidencePayload | null) => void;
}) {
  if (slide.type === "summary") {
    return (
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col overflow-hidden py-1">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
          <div className="min-h-0 flex-1 overflow-hidden">
            <SummarySlideView
              slide={slide}
              displayTimeZone={displayTimeZone}
              onOpenEvidence={onOpenEvidence}
            />
          </div>
        </div>
      </div>
    );
  }
  const imgUrl = `/api/presentations/${presentationId}/capture?kind=${slide.captureKind}&competitor=${slide.competitorId}`;
  const sourceLink =
    slide.presentationSourceUrl ?? presentationSourceUrl(slide.requestedUrl, slide.sourceUrl);
  const unavailableLabel = captureUnavailableLabel(slide.status, slide.freshnessLabel);
  const diagnostic = captureDiagnosticNote(slide.status, slide.freshnessLabel);
  const isPricing = slide.captureKind === "pricing";
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {isPricing ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
          <PricingSlideHeader
            slide={slide}
            sourceLink={sourceLink}
            displayTimeZone={displayTimeZone}
            onOpenEvidence={onOpenEvidence}
          />
          <PricingComparisonTable
            slide={slide}
            displayTimeZone={displayTimeZone}
            onOpenEvidence={onOpenEvidence}
          />
          <PricingCapturePreview
            className="min-h-0 flex-1"
            src={imgUrl}
            alt={`${slide.competitorName} pricing screenshot`}
            unavailableLabel={unavailableLabel}
            onOpenLightbox={() => onLightbox(true)}
          />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
          <div className="flex shrink-0 flex-wrap items-start justify-between gap-2">
            <section className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold">
                {slide.competitorName} — Homepage
              </h2>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                {slide.status !== "ok" ? (
                  <span className="text-warning">{unavailableLabel}</span>
                ) : slide.freshnessLabel ? (
                  <span>{slide.freshnessLabel}</span>
                ) : null}
                {diagnostic ? <span>{diagnostic}</span> : null}
                <span>Captured {formatBriefingDate(slide.capturedAt, displayTimeZone)}</span>
                <a
                  href={sourceLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-link hover:underline"
                >
                  Source <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </div>
            </section>
          </div>
          <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 items-center justify-center overflow-hidden">
            <button
              type="button"
              className="flex h-full max-h-full w-full items-center justify-center overflow-hidden rounded-lg border border-border bg-surface shadow-sm ring-1 ring-border/60"
              onClick={() => onLightbox(!lightbox)}
              aria-label="Open full-size screenshot"
            >
              <CaptureImage
                key={imgUrl}
                src={imgUrl}
                alt={`${slide.competitorName} homepage screenshot`}
                className="max-h-full max-w-full bg-sidebar object-contain"
                unavailableLabel={unavailableLabel}
              />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Lightbox({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-6">
      <button type="button" className="absolute inset-0" aria-label="Close lightbox" onClick={onClose} />
      <CaptureImage src={src} alt={alt} className="relative z-10 max-h-full max-w-full object-contain" />
    </div>
  );
}