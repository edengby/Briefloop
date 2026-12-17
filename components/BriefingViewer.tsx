"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download, ExternalLink } from "lucide-react";
import type { SlideDefinition, SlideModel } from "@/src/presentation/slide-model";
import { CaptureImage } from "@/components/CaptureImage";
import { EvidenceDrawer, type EvidencePayload } from "@/components/EvidenceDrawer";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { slideLabel, slideShortLabel } from "@/lib/slide-labels";
import { formatBriefingDate, cn } from "@/lib/utils";
import { presentationSourceUrl } from "@/lib/source-url";
import { SummarySlideView } from "@/components/SummarySlideView";
import {
  captureDiagnosticNote,
  captureUnavailableLabel,
} from "@/lib/presentation-display";

type Meta = {
  id: string;
  title: string;
  status: string;
  createdAt: string;
  kind: string;
  runId: string;
};

export function BriefingViewer({ presentationId }: { presentationId: string }) {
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
            {meta ? <span>{formatBriefingDate(meta.createdAt)}</span> : null}
            {meta ? <StatusBadge status={meta.status} /> : null}
            {meta?.kind === "scheduled" ? <span>Weekly</span> : <span>Manual</span>}
          </div>
        </div>
        <DownloadLink id={presentationId} ready={loadState === "ready" && Boolean(model)} />
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background px-6 py-4">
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
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-2">
            <Button
              variant="secondary"
              disabled={index <= 0}
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              disabled={index >= total - 1}
              onClick={() => setIndex((i) => Math.min(total - 1, i + 1))}
            >
              Next
            </Button>
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            Slide {index + 1} / {total}
          </p>
        </div>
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
  lightbox,
  onLightbox,
  onOpenEvidence,
}: {
  presentationId: string;
  slide: SlideDefinition;
  lightbox: boolean;
  onLightbox: (v: boolean) => void;
  onOpenEvidence: (p: EvidencePayload | null) => void;
}) {
  if (slide.type === "summary") {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center py-2">
        <div className="aspect-video w-full max-h-[min(56vh,720px)] overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
          <SummarySlideView slide={slide} onOpenEvidence={onOpenEvidence} />
        </div>
      </div>
    );
  }
  const imgUrl = `/api/presentations/${presentationId}/capture?kind=${slide.captureKind}&competitor=${slide.competitorId}`;
  const sourceLink =
    slide.presentationSourceUrl ?? presentationSourceUrl(slide.requestedUrl, slide.sourceUrl);
  const unavailableLabel = captureUnavailableLabel(slide.status, slide.freshnessLabel);
  const diagnostic = captureDiagnosticNote(slide.status, slide.freshnessLabel);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <section>
          <h2 className="text-sm font-semibold">
            {slide.competitorName} — {slide.captureKind === "home" ? "Homepage" : "Pricing"}
          </h2>
          {slide.status !== "ok" ? (
            <p className="mt-1 text-sm text-warning">{unavailableLabel}</p>
          ) : slide.freshnessLabel ? (
            <p className="mt-1 text-xs text-muted-foreground">{slide.freshnessLabel}</p>
          ) : null}
          {diagnostic ? (
            <p className="mt-1 text-xs text-muted-foreground">{diagnostic}</p>
          ) : null}
          {slide.captureKind === "pricing" && slide.pricingVerified === false && slide.status === "ok" ? (
            <p className="mt-1 text-xs text-warning">Pricing extraction unverified on this capture.</p>
          ) : null}
          <p className="mt-1 text-xs text-muted-foreground">
            Captured {formatBriefingDate(slide.capturedAt)}
          </p>
          <a
            href={sourceLink}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex items-center gap-1 text-xs text-link hover:underline break-all"
          >
            Source <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        </section>
        {slide.captureKind === "pricing" ? (
          <Button
            variant="secondary"
            className="shrink-0"
            onClick={() => onOpenEvidence({ mode: "pricing", slide })}
          >
            View evidence
          </Button>
        ) : null}
      </div>

      <div className="mx-auto flex w-full max-w-5xl min-h-0 flex-1 items-center justify-center">
        <button
          type="button"
          className="aspect-video w-full max-h-[min(56vh,720px)] overflow-hidden rounded-lg border border-border bg-surface shadow-sm"
          onClick={() => onLightbox(!lightbox)}
          aria-label="Open full-size screenshot"
        >
          <CaptureImage
            key={imgUrl}
            src={imgUrl}
            alt={`${slide.competitorName} ${slide.captureKind} screenshot`}
            className="h-full w-full min-h-[200px] object-contain bg-sidebar"
            unavailableLabel={unavailableLabel}
          />
        </button>
      </div>

      {slide.captureKind === "pricing" ? (
        <PricingPlans slide={slide} onOpenEvidence={onOpenEvidence} />
      ) : null}
    </div>
  );
}

function PricingPlans({
  slide,
  onOpenEvidence,
}: {
  slide: Extract<SlideDefinition, { type: "competitor" }>;
  onOpenEvidence: (p: EvidencePayload | null) => void;
}) {
  if (slide.plans.length === 0) {
    return (
      <p className="text-sm text-muted">
        {slide.status === "ok"
          ? "No verified plan prices extracted from this capture."
          : "Pricing details unavailable — see status above."}
      </p>
    );
  }
  return (
    <ul className="mx-auto w-full max-w-5xl space-y-2 text-sm">
      {slide.plans.map((p) => (
        <li
          key={p.planKey}
          className="flex flex-wrap items-baseline justify-between gap-2 rounded-md border border-border px-3 py-2"
        >
          <span className="font-medium">
            {p.planName}: {p.amountText}{" "}
            <span className="text-muted">
              ({p.interval}
              {p.billingBasis === "per_seat" ? ", per seat" : ""})
            </span>
          </span>
          <button
            type="button"
            className="text-xs text-link hover:underline"
            onClick={() => onOpenEvidence({ mode: "pricing", slide })}
          >
            Evidence
          </button>
        </li>
      ))}
    </ul>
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