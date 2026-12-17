export type PricingPlanRow = {
  planKey: string;
  planName: string;
  amountText: string;
  currency: string;
  interval: string;
  evidenceSnippet: string;
  /** per_seat | flat_monthly | annual | unknown — from evidence snippet only */
  billingBasis?: string;
  /** monthly | annual | unknown — how the customer is billed when known */
  billingCommitment?: string;
  /** Unit shown in the UI (may differ from commitment for annual prepay shown as $/mo). */
  displayInterval?: string;
  /** How this row was tied to capture evidence after validation. */
  evidenceSource?: "evidence_block" | "row_text" | "capture_text";
};