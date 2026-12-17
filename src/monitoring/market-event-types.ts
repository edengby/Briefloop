export type MarketEventStatus =
  | "active"
  | "expired"
  | "no_longer_observed"
  | "verification_unavailable";

export type MarketEventType =
  | "price_increase"
  | "price_decrease"
  | "plan_added"
  | "plan_removed"
  | "temporary_discount"
  | "limited_time_promotion"
  | "introductory_pricing"
  | "free_trial_extension"
  | "bonus_credits"
  | "annual_subscription_discount"
  | "promotional_coupon"
  | "billing_condition_change"
  | "other";

export type MarketEventRecord = {
  id: string;
  competitorId: string;
  eventType: MarketEventType;
  planName: string | null;
  promotionTitle: string | null;
  description: string | null;
  originalPriceText: string | null;
  currentPriceText: string | null;
  currency: string | null;
  discountPercent: number | null;
  billingInterval: string | null;
  billingBasis: string | null;
  eligibilityRestrictions: string | null;
  promotionalCode: string | null;
  explicitStartDate: string | null;
  explicitExpirationDate: string | null;
  status: MarketEventStatus;
  fingerprint: string;
  firstObservedAt: string;
  lastVerifiedAt: string;
  sourceUrl: string | null;
  latestCaptureId: string | null;
  latestSnapshotId: string | null;
};

export type MarketActivitySlideItem = {
  competitorId: string;
  competitorName: string;
  eventType: MarketEventType;
  description: string;
  originalPriceText?: string | null;
  currentPriceText?: string | null;
  conditions?: string | null;
  observationPeriod: string;
  sourceUrl?: string | null;
  captureId?: string | null;
  status: MarketEventStatus;
  firstObservedAt: string;
  explicitExpirationDate?: string | null;
};