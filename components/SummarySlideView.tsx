import type { SlideDefinition } from "@/src/presentation/slide-model";
import { formatBriefingDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { EvidencePayload } from "@/components/EvidenceDrawer";

export function SummarySlideView({
  slide,
  displayTimeZone,
  onOpenEvidence,
}: {
  slide: Extract<SlideDefinition, { type: "summary" }>;
  displayTimeZone: string;
  onOpenEvidence: (p: EvidencePayload | null) => void;
}) {
  return (
    <div className="mx-auto flex h-full w-full max-w-4xl flex-col justify-between p-8 md:p-10">
      <div className="border-l-[3px] border-accent pl-4">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">{slide.title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{slide.comparisonPeriod}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Generated {formatBriefingDate(slide.generatedAt, displayTimeZone)}
        </p>
      </div>

      {slide.pricingComparisonSummary && slide.pricingComparisonSummary.length > 0 ? (
        <section className="mt-6 rounded-lg border border-border bg-surface-hover/30 px-4 py-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Pricing vs history
          </h3>
          <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-foreground">
            {slide.pricingComparisonSummary.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {slide.marketActivityThisWeek && slide.marketActivityThisWeek.length > 0 ? (
        <section className="mt-8">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Market activity this week
          </h3>
          <ul className="mt-3 space-y-2 text-sm">
            {slide.marketActivityThisWeek.slice(0, 8).map((ev, i) => (
              <li key={i} className="rounded-md border border-border bg-surface-hover/40 px-3 py-2">
                <span className="font-medium">{ev.competitorName}</span>
                <span className="text-muted-foreground"> · {ev.eventType.replace(/_/g, " ")}</span>
                <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{ev.description}</p>
                {ev.sourceUrl ? (
                  <a
                    className="mt-1 inline-block text-xs text-accent hover:underline"
                    href={ev.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Source
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Pricing changes
          </h3>
          {slide.findings.length > 0 ? (
            <ul className="mt-3 space-y-2 text-sm">
              {slide.findings.map((f, i) => (
                <li key={i} className="rounded-md border border-border bg-surface-hover/50 px-3 py-2">
                  <span className="font-medium">{f.competitorName}</span>
                  <p className="mt-1 text-muted-foreground text-xs leading-relaxed">
                    {f.why ?? "Verified change recorded for this comparison period."}
                  </p>
                </li>
              ))}
            </ul>
          ) : slide.baselineStatus === "first_run" ? (
            <p className="mt-3 text-sm leading-relaxed">
              No weekly baseline yet. The next scheduled briefing will establish comparison
              context.
            </p>
          ) : slide.noVerifiedChanges ? (
            <p className="mt-3 text-sm leading-relaxed">
              No relevant verified pricing changes in this comparison period.
            </p>
          ) : (
            <p className="mt-3 text-sm leading-relaxed">
              Comparison could not be completed with verified pricing evidence.
            </p>
          )}
        </section>

        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Coverage &amp; limitations
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            {slide.partialWarning ? (
              <li className="rounded-md border border-warning/40 bg-warning/5 px-3 py-2 text-warning">
                {slide.partialWarning}
              </li>
            ) : (
              <li>All configured competitors were included in this run.</li>
            )}
            {slide.baselineStatus === "first_run" && slide.findings.length === 0 ? (
              <li>Baseline comparison not available for this briefing.</li>
            ) : null}
            {slide.coverageGaps?.map((gap) => (
              <li key={gap} className="rounded-md border border-border px-3 py-2 text-xs leading-relaxed">
                {gap}
              </li>
            ))}
          </ul>
          {slide.findings.length > 0 ? (
            <Button
              className="mt-4"
              variant="secondary"
              onClick={() => onOpenEvidence({ mode: "summary", findings: slide.findings })}
            >
              View verified evidence
            </Button>
          ) : null}
        </section>
      </div>

      <p className="mt-6 text-[10px] text-muted-foreground">briefloop · Brightloop workspace</p>
    </div>
  );
}