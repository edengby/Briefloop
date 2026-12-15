"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { TIDEMARK_CONFIG } from "@/src/config";

type PresentationRow = {
  id: string;
  title: string;
  status: string;
  runId: string;
  createdAt: string;
  hasDeck: number | boolean;
  progress?: { stage?: string; status?: string } | null;
};

export function HomeDashboard() {
  const [items, setItems] = useState<PresentationRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/presentations");
    if (!res.ok) return;
    const data = (await res.json()) as { presentations: PresentationRow[] };
    setItems(data.presentations);
    const inFlight = data.presentations.find(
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
    const res = await fetch("/api/presentations", { method: "POST" });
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
        <h1 className="text-2xl font-semibold tracking-tight">{TIDEMARK_CONFIG.productName}</h1>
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
        {TIDEMARK_CONFIG.tagline} Runs in the background — you can close this tab while
        collecting.
      </p>
      {generating ? (
        <div
          className="mt-4 rounded-md border border-accent/40 bg-accent/10 px-4 py-3 text-sm"
          role="status"
        >
          Generating briefing
          {activeRunId ? (
            <span className="block text-xs text-muted mt-1">Run {activeRunId.slice(0, 8)}…</span>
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
                    {p.status} · {p.createdAt}
                  </p>
                </div>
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
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}