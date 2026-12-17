"use client";

import { useCallback, useEffect, useState } from "react";
import { formatBriefingDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { MarketEventRecord } from "@/src/monitoring/market-event-types";

type EventRow = MarketEventRecord & { competitorName: string };

type Filter = "all" | "price" | "promotions";

export function MarketActivityView() {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [competitor, setCompetitor] = useState<string>("");
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [selected, setSelected] = useState<EventRow | null>(null);

  const load = useCallback(async () => {
    setLoadState("loading");
    const params = new URLSearchParams();
    if (filter === "price") params.set("category", "price");
    if (filter === "promotions") params.set("category", "promotions");
    if (competitor) params.set("competitor", competitor);
    const res = await fetch(`/api/market-events?${params.toString()}`);
    if (!res.ok) {
      setLoadState("error");
      return;
    }
    const data = (await res.json()) as { events: EventRow[] };
    setEvents(data.events);
    setLoadState("ready");
  }, [filter, competitor]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="mt-6 flex min-h-0 flex-1 flex-col gap-4" data-testid="market-activity-ready">
      <div className="flex flex-wrap items-center gap-2">
        {(["all", "price", "promotions"] as const).map((f) => (
          <Button
            key={f}
            variant={filter === f ? "primary" : "secondary"}
            onClick={() => setFilter(f)}
          >
            {f === "all" ? "All activity" : f === "price" ? "Price changes" : "Promotions"}
          </Button>
        ))}
        <select
          className="ml-2 rounded-md border border-border bg-surface px-2 py-1.5 text-sm"
          value={competitor}
          onChange={(e) => setCompetitor(e.target.value)}
          aria-label="Competitor filter"
        >
          <option value="">All competitors</option>
          <option value="lovable">Lovable</option>
          <option value="replit">Replit</option>
          <option value="bolt">Bolt</option>
        </select>
      </div>

      {loadState === "loading" ? (
        <p className="text-sm text-muted">Loading activity…</p>
      ) : loadState === "error" ? (
        <p className="text-sm text-error">Could not load market activity.</p>
      ) : events.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-surface-hover/30 px-6 py-12 text-center">
          <p className="text-sm font-medium">No verified events yet</p>
          <p className="mt-2 text-xs text-muted">
            Events appear after twice-daily monitoring verifies pricing or promotions.
          </p>
        </div>
      ) : (
        <ul className="space-y-2 overflow-y-auto">
          {events.map((ev) => (
            <li
              key={ev.id}
              className="rounded-lg border border-border bg-surface px-4 py-3 text-sm transition hover:bg-surface-hover/50"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="font-medium">{ev.competitorName}</span>
                  <span className="text-muted"> · {ev.eventType.replace(/_/g, " ")}</span>
                </div>
                <span className="text-xs text-muted capitalize">{ev.status.replace(/_/g, " ")}</span>
              </div>
              <p className="mt-1 text-muted-foreground text-xs leading-relaxed">
                {ev.description ?? ev.promotionTitle}
              </p>
              {(ev.originalPriceText || ev.currentPriceText) && (
                <p className="mt-1 text-xs">
                  {ev.originalPriceText ? `${ev.originalPriceText} → ` : ""}
                  {ev.currentPriceText}
                </p>
              )}
              {ev.eligibilityRestrictions ? (
                <p className="mt-1 text-xs text-muted">{ev.eligibilityRestrictions}</p>
              ) : null}
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted">
                <span>First seen {formatBriefingDate(ev.firstObservedAt)}</span>
                {ev.explicitExpirationDate ? (
                  <span>Expires {formatBriefingDate(ev.explicitExpirationDate)}</span>
                ) : null}
                <button
                  type="button"
                  className="text-accent hover:underline"
                  onClick={() => setSelected(ev)}
                >
                  View evidence
                </button>
                {ev.sourceUrl ? (
                  <a className="text-accent hover:underline" href={ev.sourceUrl} target="_blank" rel="noreferrer">
                    Source
                  </a>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      {selected ? (
        <aside
          className="fixed inset-y-0 right-0 z-50 w-full max-w-md border-l border-border bg-surface p-4 shadow-sm"
          role="dialog"
          aria-label="Event evidence"
        >
          <Button variant="secondary" onClick={() => setSelected(null)}>
            Close
          </Button>
          <h2 className="mt-4 text-sm font-semibold">{selected.competitorName}</h2>
          <p className="mt-2 text-xs text-muted">{selected.description}</p>
          {selected.promotionalCode ? (
            <p className="mt-2 text-xs">Code: {selected.promotionalCode}</p>
          ) : null}
          {selected.sourceUrl ? (
            <a className="mt-4 inline-block text-sm text-accent" href={selected.sourceUrl}>
              Open source page
            </a>
          ) : (
            <p className="mt-4 text-xs text-warning">Source link unavailable for this event.</p>
          )}
        </aside>
      ) : null}
    </div>
  );
}