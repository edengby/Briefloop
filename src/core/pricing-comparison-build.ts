import type Database from "better-sqlite3";
import type { PricingPlanRow } from "@/src/core/pricing";
import { formatPlanPriceDisplay } from "@/src/core/format-display-price";
import { normalizePlanRow } from "@/src/core/pricing-normalize";
import {
  computeChangeLabel,
  formatChangeForRow,
  formatPriceCell,
  knownPlanAmount,
  plansAreComparable,
  type PricingComparisonChange,
  type PricingComparisonRow,
} from "@/src/core/pricing-comparison";
import {
  listBriefingCapturePlansBefore,
  listVerifiedSnapshotsBefore,
} from "@/src/storage/pricing-history";
import { citationForCapture } from "@/src/core/pricing-comparison-citation";

function normalizeInterval(v: string | undefined): string {
  const s = String(v ?? "unknown").toLowerCase();
  if (["month", "monthly", "mo"].includes(s)) return "monthly";
  if (["year", "annual", "yearly", "yr"].includes(s)) return "annual";
  return s;
}

function findPreviousPlan(
  db: Database.Database,
  competitorId: string,
  beforeIso: string,
  current: PricingPlanRow,
  requireComparable: boolean,
): { plan: PricingPlanRow; captureId: string; collectedAt: string; sourceUrl: string } | null {
  const snapshots = [
    ...listVerifiedSnapshotsBefore(db, competitorId, beforeIso),
    ...listBriefingCapturePlansBefore(db, competitorId, beforeIso),
  ].sort((a, b) => Date.parse(b.collectedAt) - Date.parse(a.collectedAt));

  const seen = new Set<string>();
  for (const snap of snapshots) {
    const dedupe = `${snap.collectedAt}:${snap.captureId}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    for (const candidate of snap.plans) {
      if (candidate.planKey !== current.planKey) continue;
      if (requireComparable && !plansAreComparable(current, candidate)) continue;
      if (knownPlanAmount(candidate) === null) continue;
      return {
        plan: candidate,
        captureId: snap.captureId ?? "",
        collectedAt: snap.collectedAt,
        sourceUrl: snap.sourceUrl ?? "",
      };
    }
  }
  return null;
}

/** Build persisted comparison rows for a competitor pricing slide (run once at briefing generation). */
export function buildPricingComparisonRows(
  db: Database.Database,
  competitorId: string,
  slide: {
    plans: PricingPlanRow[];
    captureId: string;
    capturedAt: string;
    sourceUrl: string;
    requestedUrl: string;
    pricingVerified?: boolean;
  },
): PricingComparisonRow[] {
  if (!slide.plans.length) return [];

  const rows: PricingComparisonRow[] = [];
  for (const plan of slide.plans) {
    const norm = normalizePlanRow(plan);
    if (norm.price.kind === "contact" && norm.verified) {
      const currentCit = citationForCapture(db, slide.captureId, slide.capturedAt, {
        evidenceSnippet: plan.evidenceSnippet,
        planName: plan.planName,
      });
      rows.push({
        planKey: plan.planKey,
        planName: plan.planName,
        currentPriceText: norm.price.rawText,
        previousPriceText: null,
        changeLabel: "—",
        changeDirection: "unverified",
        currentCaptureId: slide.captureId,
        currentObservedAt: slide.capturedAt,
        currentSourceUrl: slide.sourceUrl,
        evidenceSnippet: plan.evidenceSnippet,
        currentCaptureCitation: currentCit?.excerpt ?? undefined,
        currentCollectionEngine: currentCit?.collectionEngine,
        currentFirecrawlFinalUrl: currentCit?.firecrawlFinalUrl ?? undefined,
        currentCitationLabel: currentCit?.label,
      });
      continue;
    }
    const currentAmount = knownPlanAmount(plan);
    if (currentAmount === null) continue;

    let prev = findPreviousPlan(db, competitorId, slide.capturedAt, plan, true);
    let termsMismatch = false;
    if (!prev) {
      const loose = findPreviousPlan(db, competitorId, slide.capturedAt, plan, false);
      if (loose) {
        prev = loose;
        termsMismatch = !plansAreComparable(plan, loose.plan);
      }
    }

    let previousPriceText: string | null = null;
    let changeLabel = "—";
    let changeDirection: PricingComparisonChange = "missing_previous";
    let prevCaptureId: string | undefined;
    let prevObservedAt: string | undefined;
    let prevSource: string | undefined;
    let prevSnippet: string | undefined;
    let changeAmountLabel: string | undefined;

    const uncertainty =
      plan.billingCommitment &&
      normalizeInterval(plan.billingCommitment) !== normalizeInterval(plan.interval)
        ? `Displayed as ${plan.interval}; billing commitment ${plan.billingCommitment}`
        : plan.interval === "unknown"
          ? "Billing interval not verified from capture"
          : undefined;

    if (prev) {
      const prevAmount = knownPlanAmount(prev.plan);
      if (prevAmount !== null) {
        previousPriceText = formatPriceCell(prev.plan);
        prevCaptureId = prev.captureId || undefined;
        prevObservedAt = prev.collectedAt;
        prevSource = prev.sourceUrl || undefined;
        prevSnippet = prev.plan.evidenceSnippet;
        const change = formatChangeForRow(
          computeChangeLabel(prevAmount, currentAmount, termsMismatch),
        );
        changeLabel = change.label;
        changeDirection = change.direction;
        changeAmountLabel = change.amountLabel;
      }
    }

    const currentFmt = formatPlanPriceDisplay(plan);
    const prevFmt = prev ? formatPlanPriceDisplay(prev.plan) : null;

    const currentCit = citationForCapture(db, slide.captureId, slide.capturedAt, {
      evidenceSnippet: plan.evidenceSnippet,
      planName: plan.planName,
    });
    const previousCit =
      prevCaptureId && prevObservedAt
        ? citationForCapture(db, prevCaptureId, prevObservedAt, {
            evidenceSnippet: prevSnippet,
            planName: plan.planName,
          })
        : null;

    rows.push({
      planKey: plan.planKey,
      planName: plan.planName,
      currentPriceText: currentFmt.headline,
      currentPriceSublines: currentFmt.sublines.length ? currentFmt.sublines : undefined,
      previousPriceText,
      previousPriceSublines: prevFmt?.sublines.length ? prevFmt.sublines : undefined,
      changeLabel,
      changeAmountLabel,
      changeDirection,
      currentCaptureId: slide.captureId,
      currentObservedAt: slide.capturedAt,
      previousCaptureId: prevCaptureId,
      previousObservedAt: prevObservedAt,
      currentSourceUrl: slide.sourceUrl,
      previousSourceUrl: prevSource,
      evidenceSnippet: plan.evidenceSnippet,
      previousEvidenceSnippet: prevSnippet,
      currentCaptureCitation: currentCit?.excerpt ?? undefined,
      previousCaptureCitation: previousCit?.excerpt ?? undefined,
      currentCollectionEngine: currentCit?.collectionEngine,
      previousCollectionEngine: previousCit?.collectionEngine,
      currentFirecrawlFinalUrl: currentCit?.firecrawlFinalUrl ?? undefined,
      previousFirecrawlFinalUrl: previousCit?.firecrawlFinalUrl ?? undefined,
      currentCitationLabel: currentCit?.label,
      previousCitationLabel: previousCit?.label,
      billingUncertainty: uncertainty,
    });
  }
  return rows;
}