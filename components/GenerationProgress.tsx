"use client";

import { Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { generationStepLabel } from "@/lib/presentation-display";

type CompetitorProgress = { id: string; name: string; status: string };

function StepDot({ step }: { step: ReturnType<typeof generationStepLabel> }) {
  return (
    <span
      className={cn(
        "inline-block h-2 w-2 shrink-0 rounded-full",
        step === "Verified" && "bg-success",
        step === "Collected" && "bg-muted-foreground/40",
        step === "Collecting" && "bg-accent animate-pulse",
        step === "Verifying" && "bg-accent animate-pulse",
        step === "Waiting" && "bg-border",
      )}
      aria-hidden
    />
  );
}

export function GenerationProgress({
  competitors,
  className,
  onStop,
  stopping,
}: {
  runId?: string | null;
  competitors?: CompetitorProgress[] | null;
  className?: string;
  onStop?: () => void;
  stopping?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-surface px-3 py-2.5 text-sm",
        className,
      )}
      role="status"
    >
      <p className="font-semibold text-foreground">Generating your briefing</p>
      <div className="mt-0.5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Collection continues in the background. You can keep reviewing earlier decks.
        </p>
        {onStop ? (
          <Button
            type="button"
            variant="danger"
            onClick={onStop}
            disabled={stopping}
            className="h-8 shrink-0 border-0 bg-destructive px-2.5 text-xs text-white hover:bg-destructive/90"
          >
            <Square className="h-3 w-3 fill-current" aria-hidden />
            {stopping ? "Stopping…" : "Stop"}
          </Button>
        ) : null}
      </div>
      {competitors && competitors.length > 0 ? (
        <ul className="mt-3 space-y-1 text-xs">
          {competitors.map((c) => {
            const step = generationStepLabel(c.status);
            return (
              <li key={c.id} className="flex items-center justify-between gap-2">
                <span className="text-foreground">{c.name}</span>
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <StepDot step={step} />
                  {step}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">Waiting for worker…</p>
      )}
    </div>
  );
}