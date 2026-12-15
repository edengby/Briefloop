"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import type { SlideDefinition, SlideModel } from "@/src/presentation/slide-model";

export default function BriefingViewerPage() {
  const params = useParams<{ id: string }>();
  const [model, setModel] = useState<SlideModel | null>(null);
  const [index, setIndex] = useState(0);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    async function load() {
      const res = await fetch(`/api/presentations/${params.id}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        model: SlideModel;
        title: string;
        status: string;
      };
      setModel(data.model);
      setTitle(data.title);
      setStatus(data.status);
    }
    void load();
  }, [params.id]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!model) return;
      if (e.key === "ArrowRight") setIndex((i) => Math.min(model.slides.length - 1, i + 1));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [model]);

  const slide = model?.slides[index];

  return (
    <AppShell>
      <div className="max-w-3xl">
        <Link href="/" className="text-sm text-muted hover:text-foreground">
          ← Briefings
        </Link>
        <h1 className="mt-4 text-xl font-semibold">{title || "Briefing"}</h1>
        <p className="text-xs text-muted mt-1">Run status: {status}</p>
        {slide ? (
          <SlideBody id={params.id} slide={slide} />
        ) : (
          <p className="mt-6 text-sm text-muted">Loading slides…</p>
        )}
        <div className="mt-8 flex gap-2">
          {model?.slides.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIndex(i)}
              className={`h-2 w-8 rounded-full ${i === index ? "bg-accent" : "bg-white/10"}`}
              aria-label={`Slide ${i + 1}`}
            />
          ))}
        </div>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            className="rounded border border-border px-3 py-1 text-sm"
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
          >
            Prev
          </button>
          <button
            type="button"
            className="rounded border border-border px-3 py-1 text-sm"
            onClick={() =>
              setIndex((i) => Math.min((model?.slides.length ?? 1) - 1, i + 1))
            }
          >
            Next
          </button>
          <Link
            href={`/api/presentations/${params.id}/download`}
            className="rounded border border-border px-3 py-1 text-sm text-accent"
          >
            Download PPTX
          </Link>
        </div>
      </div>
    </AppShell>
  );
}

function SlideBody({ id, slide }: { id: string; slide: SlideDefinition }) {
  if (slide.type === "title") {
    return (
      <div className="mt-6">
        <h2 className="text-lg font-medium">{slide.title}</h2>
        <p className="mt-2 text-sm text-muted">{slide.subtitle}</p>
        <p className="mt-4 text-xs text-muted">Generated {slide.generatedAt}</p>
      </div>
    );
  }

  const imgUrl = `/api/presentations/${id}/capture?kind=${slide.captureKind}`;

  return (
    <div className="mt-6">
      <h2 className="text-lg font-medium">
        {slide.competitorName} — {slide.captureKind}
      </h2>
      <p className="mt-2 text-xs text-muted">Captured {slide.capturedAt}</p>
      <a
        href={slide.sourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1 block text-sm text-accent hover:underline break-all"
      >
        {slide.sourceUrl}
      </a>
      <div className="mt-4 overflow-hidden rounded-md border border-border bg-black/20">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imgUrl} alt={`${slide.captureKind} screenshot`} className="w-full" />
      </div>
      <ul className="mt-4 text-sm text-muted">
        {slide.plans.length === 0 ? (
          <li>No plan rows extracted (check capture)</li>
        ) : (
          slide.plans.map((p) => (
            <li key={p.planKey}>
              {p.planName}: {p.amountText} ({p.interval})
            </li>
          ))
        )}
      </ul>
    </div>
  );
}