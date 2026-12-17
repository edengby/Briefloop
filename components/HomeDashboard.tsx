"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BRIEFLOOP_CONFIG } from "@/src/config";
import { formatBriefingHistoryLine } from "@/lib/time-display";
import { applyPresentationsFetchResult } from "@/lib/refresh-presentations-list";
import { useDisplayTimeZone } from "@/lib/use-display-timezone";

type PresentationRow = {
  id: string;
  title: string;
  status: string;
  runId: string;
  createdAt: string;
  hasDeck: number | boolean;
  kind?: string;
  progress?: { stage?: string; status?: string } | null;
};

export function HomeDashboard() {
  const displayTimeZone = useDisplayTimeZone();
  const [items, setItems] = useState<PresentationRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/presentations");
    const data = res.ok
      ? ((await res.json()) as {
          presentations: (PresentationRow & { progressJson?: string })[];
        })
      : null;
    setItems((prev) => applyPresentationsFetchResult(res, data, prev).items);
    if (!res.ok) {
      setError("Could not refresh briefing history — showing last loaded list");
      return;
    }
    setError(null);
    const inFlight = data?.presentations.find(
      (p) => p.status === "queued" || p.status === "running",
    );
    setActiveRunId(inFlight?.runId ?? null);
  }, []);

  useEffect(() => {
    void refresh();
    const t = setInterval(refresh, 3000);
    return () => clearInterval(t);
  }, [refresh]);

  async function generate() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/presentations", {
      method: "POST",
      headers: { Origin: window.location.origin },
    });
    setBusy(false);
    if (!res.ok) {
      setError("Could not start generation");
      return;
    }
    const body = (await res.json()) as { runId: string };
    setActiveRunId(body.runId);
    await refresh();
  }

  const generating = items.some((p) => p.status === "queued" || p.status === "running");

  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">{BRIEFLOOP_CONFIG.productName}</h1>
        <button
          type="button"
          onClick={generate}
          disabled={busy || generating}
          className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {generating ? "Generating…" : busy ? "Starting…" : "Generate briefing"}
        </button>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        {BRIEFLOOP_CONFIG.tagline} Runs in the background — you can close this tab while
        collecting.
      </p>
      {generating ? (
        <div
          className="mt-4 rounded-md border border-accent/40 bg-accent/10 px-4 py-3 text-sm"
          role="status"
        >
          Generating briefing
          {activeRunId ? (
            <span className="block text-xs text-muted mt-1">
              Run {activeRunId.slice(0, 8)}…
              {items.find((p) => p.runId === activeRunId)?.progress?.stage
                ? ` · ${items.find((p) => p.runId === activeRunId)?.progress?.stage} ${items.find((p) => p.runId === activeRunId)?.progress?.status}`
                : null}
            </span>
          ) : null}
        </div>
      ) : null}
      {error ? <p className="mt-2 text-sm text-red-400">{error}</p> : null}
      <div className="mt-8 rounded-lg border border-border bg-card">
        {items.length === 0 ? (
          <p className="p-6 text-sm text-muted">
            No briefings yet. Generate your first presentation — Lovable, Replit, and Bolt are already
            configured.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((p) => (
              <li key={p.runId} className="flex items-center justify-between px-4 py-3 text-sm">
                <div>
                  {p.hasDeck ? (
                    <Link href={`/briefings/${p.id}`} className="font-medium hover:underline">
                      {p.title}
                    </Link>
                  ) : (
                    <span className="font-medium text-muted">{p.title}</span>
                  )}
                  <p className="text-xs text-muted">
                    {p.status} · {formatBriefingHistoryLine(p.createdAt, displayTimeZone)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {p.hasDeck ? (
                    <Link
                      href={`/api/presentations/${p.id}/download`}
                      className="text-xs text-accent hover:underline"
                    >
                      Download PPTX
                    </Link>
                  ) : (
                    <span className="text-xs text-muted">In progress</span>
                  )}
                  {p.hasDeck && p.kind === "manual" ? (
                    <button
                      type="button"
                      className="text-xs text-red-400"
                      onClick={async () => {
                        if (!confirm("Delete this manual briefing?")) return;
                        const r = await fetch(`/api/presentations/${p.id}`, {
                          method: "DELETE",
                          headers: { Origin: window.location.origin },
                        });
                        if (r.ok) await refresh();
                      }}
                    >
                      Delete
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}