import type { PricingPlanRow } from "@/src/core/pricing";

export type SlideDefinition =
  | { type: "title"; title: string; subtitle: string; generatedAt: string }
  | {
      type: "competitor";
      competitorId: string;
      competitorName: string;
      captureKind: "home" | "pricing";
      imagePath: string;
      captureId: string;
      capturedAt: string;
      plans: PricingPlanRow[];
      sourceUrl: string;
      requestedUrl: string;
      status: "ok" | "failed";
    };

export type SlideModel = {
  runId: string;
  title: string;
  slides: SlideDefinition[];
  createdAt: string;
};