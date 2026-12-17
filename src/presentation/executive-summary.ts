import type { PricingComparisonChange } from "@/src/core/pricing-comparison";
import type { SlideDefinition } from "@/src/presentation/slide-model";

export type PricingComparisonRollup = {
  competitorsWithVerifiedPricing: number;
  plansCompared: number;
  unchanged: number;
  increased: number;
  decreased: number;
  noPriorComparison: number;
  termsDiffer: number;
};

/** Count change directions from persisted pricing comparison rows on this briefing. */
export function rollupPricingComparisons(slides: SlideDefinition[]): PricingComparisonRollup {
  const pricingSlides = slides.filter(
    (s): s is Extract<SlideDefinition, { type: "competitor" }> =>
      s.type === "competitor" && s.captureKind === "pricing",
  );

  const rollup: PricingComparisonRollup = {
    competitorsWithVerifiedPricing: 0,
    plansCompared: 0,
    unchanged: 0,
    increased: 0,
    decreased: 0,
    noPriorComparison: 0,
    termsDiffer: 0,
  };

  for (const slide of pricingSlides) {
    if (slide.pricingVerified) rollup.competitorsWithVerifiedPricing += 1;
    for (const row of slide.comparisonRows ?? []) {
      if (row.changeDirection === "unverified") continue;
      rollup.plansCompared += 1;
      bumpDirection(rollup, row.changeDirection);
    }
  }

  return rollup;
}

function bumpDirection(rollup: PricingComparisonRollup, direction: PricingComparisonChange): void {
  switch (direction) {
    case "none":
      rollup.unchanged += 1;
      break;
    case "increase":
      rollup.increased += 1;
      break;
    case "decrease":
      rollup.decreased += 1;
      break;
    case "missing_previous":
      rollup.noPriorComparison += 1;
      break;
    case "terms_differ":
      rollup.termsDiffer += 1;
      break;
    default:
      break;
  }
}

/** Maya-facing lines for slide 1: history comparison + baseline findings + monitoring window. */
export function formatExecutivePricingSummary(
  rollup: PricingComparisonRollup,
  opts: {
    totalCompetitors: number;
    findingsCount: number;
    marketEventsCount: number;
  },
): string[] {
  const lines: string[] = [];
  const n = opts.totalCompetitors;
  lines.push(
    `${n} competitor${n === 1 ? "" : "s"} in this briefing; ${rollup.competitorsWithVerifiedPricing} with verified pricing captures.`,
  );

  if (rollup.plansCompared > 0) {
    const segments: string[] = [];
    if (rollup.unchanged > 0) {
      segments.push(
        `${rollup.unchanged} plan price${rollup.unchanged === 1 ? "" : "s"} unchanged vs last observation`,
      );
    }
    const changed = rollup.increased + rollup.decreased;
    if (changed > 0) {
      segments.push(`${changed} with verified increase or decrease`);
    }
    if (rollup.noPriorComparison > 0) {
      segments.push(`${rollup.noPriorComparison} without prior comparison in history`);
    }
    if (rollup.termsDiffer > 0) {
      segments.push(`${rollup.termsDiffer} with billing terms mismatch`);
    }
    lines.push(`${segments.join("; ")}.`);
  } else if (rollup.competitorsWithVerifiedPricing === 0) {
    lines.push("No verified plan rows to compare against prior observations.");
  }

  lines.push(
    opts.findingsCount === 0
      ? "0 verified pricing changes vs scheduled baseline this period."
      : `${opts.findingsCount} verified pricing change${opts.findingsCount === 1 ? "" : "s"} vs scheduled baseline this period.`,
  );

  if (opts.marketEventsCount === 0) {
    lines.push(
      "0 market events from twice-daily monitoring in this window (stable pricing does not create events).",
    );
  } else {
    lines.push(
      `${opts.marketEventsCount} verified market event${opts.marketEventsCount === 1 ? "" : "s"} from twice-daily monitoring in this window.`,
    );
  }

  return lines;
}

/** Shape coverage notes for the weekly summary slide (Maya-facing). */
export function formatExecutiveCoverageGaps(
  gaps: string[] | undefined,
  opts: {
    partialWarning?: string;
    pricingVerifiedByCompetitor: { name: string; verified: boolean; homepageOk: boolean }[];
  },
): string[] {
  const lines: string[] = [];

  for (const c of opts.pricingVerifiedByCompetitor) {
    if (c.verified) {
      lines.push(`${c.name}: verified pricing captured.`);
    } else if (!c.homepageOk) {
      lines.push(`${c.name}: homepage blocked or unverified; pricing status see limitations below.`);
    } else {
      lines.push(`${c.name}: pricing not fully verified this run.`);
    }
  }

  if (opts.partialWarning) {
    lines.push(opts.partialWarning);
  }

  const technical = (gaps ?? []).filter((g) => {
    if (/pricing extraction:/i.test(g) && /evidence-block/i.test(g)) return false;
    return true;
  });

  for (const g of technical.slice(0, 6)) {
    lines.push(g.replace(/^(\w+)\s+pricing extraction:\s*/i, "$1: "));
  }

  return [...new Set(lines)].slice(0, 10);
}