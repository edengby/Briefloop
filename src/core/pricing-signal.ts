export type ParsedPricingClaim = {
  planName: string;
  amount: number;
  currency: string;
  interval: string;
  previousAmount: number | null;
};

const PLAN_PRICE_RE =
  /([A-Za-z][A-Za-z0-9+\s]*?)\s+plan\s+(?:shown\s+at\s+)?(?:US\$|\$)?(\d+(?:\.\d+)?)\s*\/?\s*(mo|month|yr|year)?/i;

const WAS_RE = /\(was\s+(?:US\$|\$)?(\d+(?:\.\d+)?)/i;

export function parsePricingSignalText(text: string): ParsedPricingClaim | null {
  const m = text.match(PLAN_PRICE_RE);
  if (!m) return null;
  const planName = m[1]!.trim();
  const amount = Number(m[2]);
  if (!Number.isFinite(amount)) return null;
  const intervalToken = (m[3] ?? "month").toLowerCase();
  const interval = /yr|year/.test(intervalToken) ? "annual" : "monthly";
  const was = text.match(WAS_RE);
  const previousAmount = was ? Number(was[1]) : null;
  return {
    planName,
    amount,
    currency: "USD",
    interval,
    previousAmount: Number.isFinite(previousAmount) ? previousAmount : null,
  };
}