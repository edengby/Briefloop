"use client";

import { ArrowDown, ArrowRight, ArrowUp, Minus } from "lucide-react";
import type { PricingComparisonRow } from "@/src/core/pricing-comparison";
import { getComparisonRowsForSlide } from "@/src/core/pricing-comparison";
import type { SlideDefinition } from "@/src/presentation/slide-model";
import type { EvidencePayload } from "@/components/EvidenceDrawer";
import { normalizePriceDisplayString } from "@/src/core/format-display-price";
import { formatBriefingDate, cn } from "@/lib/utils";

function ChangeCell({ row }: { row: PricingComparisonRow }) {
  const { changeDirection, changeLabel, changeAmountLabel } = row;
  if (changeDirection === "missing_previous" && changeLabel === "—") {
    return (
      <span className="inline-flex items-center gap-1 text-muted-foreground">
        <Minus className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>—</span>
      </span>
    );
  }
  if (changeDirection === "none" || changeLabel === "No change") {
    return (
      <span className="inline-flex items-center gap-1 text-muted-foreground">
        <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>No change</span>
      </span>
    );
  }
  if (changeDirection === "terms_differ") {
    return (
      <span className="inline-flex items-center gap-1 text-warning">
        <Minus className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>Terms differ</span>
      </span>
    );
  }
  const up = changeDirection === "increase";
  const down = changeDirection === "decrease";
  const Icon = up ? ArrowUp : down ? ArrowDown : Minus;
  const tone = up ? "text-destructive" : down ? "text-success" : "text-muted-foreground";
  return (
    <span className={cn("inline-flex flex-col items-end gap-0.5 tabular-nums", tone)}>
      <span className="inline-flex items-center gap-1">
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>{changeLabel}</span>
      </span>
      {changeAmountLabel ? (
        <span className="text-[11px] text-muted-foreground">({changeAmountLabel})</span>
      ) : null}
    </span>
  );
}

function PriceStack({
  headline,
  sublines,
  observedAt,
  displayTimeZone,
  prominent,
}: {
  headline: string;
  sublines?: string[];
  observedAt?: string;
  displayTimeZone: string;
  prominent?: boolean;
}) {
  return (
    <div className="text-right">
      {observedAt ? (
        <div className="mb-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground/80 lg:hidden">
          {formatBriefingDate(observedAt, displayTimeZone)}
        </div>
      ) : null}
      <div
        className={cn(
          "tabular-nums",
          prominent
            ? "rounded-md bg-accent/5 px-1.5 py-px text-[15px] font-bold leading-tight text-foreground"
            : "text-[13px] leading-tight text-muted-foreground",
        )}
      >
        {headline}
      </div>
      {sublines?.map((line) => (
        <p key={line} className="mt-0.5 text-[11px] text-muted-foreground">
          {line}
        </p>
      ))}
    </div>
  );
}

export function PricingComparisonTable({
  slide,
  displayTimeZone,
  onOpenEvidence,
}: {
  slide: Extract<SlideDefinition, { type: "competitor" }>;
  displayTimeZone: string;
  onOpenEvidence: (p: EvidencePayload) => void;
}) {
  const rows = getComparisonRowsForSlide(slide);
  const sharedCurrentTs = rows.every(
    (r) => r.currentObservedAt === rows[0]?.currentObservedAt,
  )
    ? rows[0]?.currentObservedAt
    : undefined;
  const sharedPrevTs =
    rows.length > 0 &&
    rows.every((r) => r.previousObservedAt && r.previousObservedAt === rows[0]?.previousObservedAt)
      ? rows[0]?.previousObservedAt
      : undefined;

  const dense = rows.length >= 4;
  const cellPad = dense ? "py-1" : "py-2";
  const headPad = dense ? "py-1.5" : "py-2.5";
  const bodyText = dense ? "text-[13px]" : "text-[14px]";

  if (rows.length === 0) {
    return (
      <div className="mx-auto w-full max-w-5xl rounded-lg border border-border bg-white px-4 py-6 text-sm text-muted-foreground">
        {slide.status === "ok"
          ? "No verified plan prices extracted from this capture."
          : "Pricing details unavailable — see status above."}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl shrink-0 overflow-hidden rounded-lg border border-border bg-white shadow-sm">
      <div className="w-full table-fixed">
        <table className={cn("w-full border-collapse", bodyText)}>
          <thead>
            <tr className="border-b border-border bg-sidebar/80 text-left text-[12px] font-medium text-muted-foreground">
              <th className={cn("w-[22%] px-3", headPad, "font-medium")}>Plan</th>
              <th className={cn("w-[22%] px-2", headPad, "text-right font-medium")}>
                <div>Current price</div>
                {sharedCurrentTs ? (
                  <div className="mt-0.5 text-[10px] font-normal normal-case text-muted-foreground/90">
                    {formatBriefingDate(sharedCurrentTs, displayTimeZone)}
                  </div>
                ) : null}
              </th>
              <th className={cn("w-[22%] px-2", headPad, "text-right font-medium")}>
                <div>Previous price</div>
                {sharedPrevTs ? (
                  <div className="mt-0.5 text-[10px] font-normal normal-case text-muted-foreground/90">
                    {formatBriefingDate(sharedPrevTs, displayTimeZone)}
                  </div>
                ) : null}
              </th>
              <th className={cn("w-[20%] px-2", headPad, "text-right font-medium")}>Change</th>
              <th className={cn("w-[14%] px-3", headPad, "text-right font-medium")}>Evidence</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.planKey}
                className={cn(
                  dense ? "min-h-[34px]" : "min-h-[40px]",
                  "border-b border-border/60 last:border-0",
                )}
              >
                <td className={cn("px-3", cellPad, "align-middle font-medium text-foreground")}>
                  {row.planName}
                </td>
                <td className={cn("px-2", cellPad, "align-middle")}>
                  <PriceStack
                    headline={normalizePriceDisplayString(row.currentPriceText)}
                    sublines={row.currentPriceSublines}
                    observedAt={sharedCurrentTs ? undefined : row.currentObservedAt}
                    displayTimeZone={displayTimeZone}
                    prominent
                  />
                </td>
                <td className={cn("px-2", cellPad, "align-middle")}>
                  {row.previousPriceText ? (
                    <button
                      type="button"
                      className="w-full text-right rounded-md transition hover:bg-sidebar/80"
                      title="View historical evidence"
                      onClick={() =>
                        onOpenEvidence({
                          mode: "pricing-row",
                          slide,
                          row,
                          focus: "previous",
                        })
                      }
                    >
                      <PriceStack
                        headline={normalizePriceDisplayString(row.previousPriceText)}
                        sublines={row.previousPriceSublines}
                        observedAt={sharedPrevTs ? undefined : row.previousObservedAt}
                        displayTimeZone={displayTimeZone}
                      />
                    </button>
                  ) : (
                    <div className="text-right text-muted-foreground">—</div>
                  )}
                </td>
                <td className={cn("px-2", cellPad, "align-middle text-right")}>
                  <ChangeCell row={row} />
                </td>
                <td className={cn("px-3", cellPad, "align-middle text-right")}>
                  <button
                    type="button"
                    className="text-[13px] font-medium text-link hover:underline"
                    title="View verified evidence for this plan"
                    onClick={() =>
                      onOpenEvidence({
                        mode: "pricing-row",
                        slide,
                        row,
                        focus: "current",
                      })
                    }
                  >
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.some((r) => r.billingUncertainty) ? (
        <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
          Comparisons withheld when billing terms or units do not match verified history.
        </p>
      ) : null}
    </div>
  );
}