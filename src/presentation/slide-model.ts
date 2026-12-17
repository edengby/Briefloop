import type { PricingPlanRow } from "@/src/core/pricing";
import type { PricingComparisonRow } from "@/src/core/pricing-comparison";
import type { PricingChange } from "@/src/core/compare";
import type { MarketActivitySlideItem } from "@/src/monitoring/market-event-types";

export type CaptureStatus = "ok" | "failed" | "stale" | "unavailable";

export type DeckFinding = {
  competitorId: string;
  competitorName: string;
  change: PricingChange;
  evidenceCaptureId?: string;
  sourceUrl?: string;
  evidenceMode?: string;
  action?: string;
  why?: string;
  confidence?: number;
};

export type SlideDefinition =
  | {
      type: "summary";
      title: string;
      generatedAt: string;
      comparisonPeriod: string;
      baselineRunId: string | null;
      baselineStatus: "available" | "unavailable" | "first_run";
      findings: DeckFinding[];
      noVerifiedChanges: boolean;
      partialWarning?: string;
      coverageGaps?: string[];
      marketActivityThisWeek?: MarketActivitySlideItem[];
      /** Rollup of comparison rows + baseline findings + monitoring events (slide 1). */
      pricingComparisonSummary?: string[];
    }
  | {
      type: "competitor";
      competitorId: string;
      competitorName: string;
      captureKind: "home" | "pricing";
      imagePath: string;
      /** Full-page capture retained for evidence when display path is a crop */
      fullCapturePath?: string;
      captureId: string;
      capturedAt: string;
      plans: PricingPlanRow[];
      sourceUrl: string;
      requestedUrl: string;
      /** Sanitized URL for deck and UI links */
      presentationSourceUrl?: string;
      status: CaptureStatus;
      freshnessLabel?: string;
      pricingVerified?: boolean;
      /** Timestamp of the current collection attempt when displaying stale/historical media */
      currentAttemptAt?: string;
      staleFromCaptureId?: string;
      staleFromCapturedAt?: string;
      /** Persisted at briefing generation for web + PPTX (immutable per briefing). */
      comparisonRows?: PricingComparisonRow[];
      collectionEngine?: "firecrawl" | "playwright";
    };

export type SlideModel = {
  runId: string;
  /** Set when the briefing is persisted — used for anchored evidence deep links. */
  presentationId?: string;
  title: string;
  slides: SlideDefinition[];
  createdAt: string;
  evidenceMode: "live" | "recorded" | "controlled";
};