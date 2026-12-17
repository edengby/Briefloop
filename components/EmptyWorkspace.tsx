"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { GenerationProgress } from "@/components/GenerationProgress";
import { usePendingBriefingNavigation } from "@/lib/use-pending-briefing-navigation";
import { cancelBriefingRun } from "@/lib/run-cancel-client";

type Competitor = { id: string; name: string; homepageUrl: string; pricingUrl: string };
type Settings = {
  scheduleEnabled: number;
  nextScheduledRunAt?: string;
};

export function EmptyWorkspace() {
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState<{ runId: string; competitors?: { id: string; name: string; status: string }[] } | null>(null);
  const [stopping, setStopping] = useState(false);
  const [stopError, setStopError] = useState<string | null>(null);
  const { markPendingNavigation, tryNavigateToCompletedBriefing } =
    usePendingBriefingNavigation();

  const refresh = useCallback(async () => {
    const [cRes, sRes, pRes] = await Promise.all([
      fetch("/api/competitors"),
      fetch("/api/settings"),
      fetch("/api/presentations"),
    ]);
    if (cRes.ok) setCompetitors(((await cRes.json()) as { competitors: Competitor[] }).competitors);
    if (sRes.ok) setSettings(((await sRes.json()) as { settings: Settings }).settings);
    if (pRes.ok) {
      const data = (await pRes.json()) as {
        presentations: {
          id: string;
          status: string;
          runId: string;
          hasDeck: number | boolean;
          progressJson?: string;
        }[];
      };
      tryNavigateToCompletedBriefing(data.presentations);
      const inflight = data.presentations.find(
        (p) => p.status === "queued" || p.status === "running",
      );
      setGenerating(Boolean(inflight));
      if (inflight) {
        const prog = inflight.progressJson
          ? (JSON.parse(inflight.progressJson) as { competitors?: { id: string; name: string; status: string }[] })
          : null;
        setProgress({ runId: inflight.runId, competitors: prog?.competitors });
      } else {
        setProgress(null);
      }
    }
  }, [tryNavigateToCompletedBriefing]);

  useEffect(() => {
    void refresh();
    const t = setInterval(refresh, 3000);
    return () => clearInterval(t);
  }, [refresh]);

  async function stopGeneration() {
    if (!progress?.runId || stopping) return;
    setStopping(true);
    setStopError(null);
    try {
      const result = await cancelBriefingRun(progress.runId);
      if (!result.ok) {
        setStopError(result.error);
        return;
      }
      setGenerating(false);
      setProgress(null);
      await refresh();
    } finally {
      setStopping(false);
    }
  }

  async function generate() {
    setBusy(true);
    const res = await fetch("/api/presentations", {
      method: "POST",
      headers: { Origin: window.location.origin },
    });
    setBusy(false);
    if (res.ok) {
      const body = (await res.json()) as { runId: string };
      markPendingNavigation(body.runId);
    }
    await refresh();
  }

  return (
    <div className="flex flex-1 items-center justify-center overflow-y-auto p-8">
      <div className="w-full max-w-lg text-center">
        <h1 className="text-lg font-semibold">No presentations yet</h1>
        <p className="mt-2 text-sm text-muted">
          Generate a competitor briefing from your configured targets. Collection runs in the background.
        </p>
        {generating && progress ? (
          <div className="mt-6 text-left">
            <GenerationProgress
              runId={progress.runId}
              competitors={progress.competitors}
              onStop={stopGeneration}
              stopping={stopping}
            />
          </div>
        ) : (
          <Button className="mt-6" onClick={generate} disabled={busy} aria-label="Generate briefing">
            Generate first briefing
          </Button>
        )}
        {stopError ? <p className="mt-3 text-sm text-error">{stopError}</p> : null}
        {competitors.length > 0 ? (
          <div className="mt-8 rounded-lg border border-border bg-surface p-4 text-left text-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Competitors</p>
            <ul className="mt-2 space-y-2">
              {competitors.map((c) => (
                <li key={c.id}>
                  <span className="font-medium">{c.name}</span>
                  <p className="text-xs text-muted truncate">{c.homepageUrl}</p>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {settings?.scheduleEnabled && settings.nextScheduledRunAt ? (
          <p className="mt-4 text-xs text-muted">
            Next scheduled run: {settings.nextScheduledRunAt}
          </p>
        ) : null}
      </div>
    </div>
  );
}