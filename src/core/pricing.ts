export type PricingPlanRow = {
  planKey: string;
  planName: string;
  amountText: string;
  currency: string;
  interval: string;
  evidenceSnippet: string;
  /** per_seat | flat_monthly | annual | unknown — from evidence snippet only */
  billingBasis?: string;
};