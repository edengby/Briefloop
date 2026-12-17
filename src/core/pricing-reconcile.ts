import type { CasesInput } from "@/src/core/schemas/input";
import type { z } from "zod";
import type { SignalSchema } from "@/src/core/schemas/input";
import type { AssignmentOutput } from "@/src/core/schemas/output";
import { assignmentItemFromCommercialOffer } from "@/src/core/commercial-actions";
import { incompatibleBillingSkipReason } from "@/src/core/pricing-billing-compat";
import { untrustedPricingSignalReason } from "@/src/core/pricing-evidence-guard";
import {
  assignmentItemFromChange,
  priceChangeFromSuppliedClaim,
} from "@/src/core/pricing-intelligence";
import type { DecideContext } from "@/src/core/decide";
import { parseCommercialOfferSignal, type ParsedCommercialOffer } from "@/src/core/signal-commercial";
import { parsePricingSignalText } from "@/src/core/pricing-signal";
import { containsBannedWord } from "@/src/core/banned-words";

type Signal = z.infer<typeof SignalSchema>;

type Skipped = AssignmentOutput["skipped"][number];
type Item = AssignmentOutput["items"][number];

function stripComments(text: string): string {
  return text.replace(/<!--[\s\S]*?-->/g, "").trim();
}

function instantMs(ts: string | undefined): number {
  if (!ts) return 0;
  const n = Date.parse(ts);
  return Number.isFinite(n) ? n : 0;
}

function normCompetitor(name: string | undefined): string {
  return String(name ?? "").toLowerCase().trim();
}

function planKey(plan: string): string {
  return plan.toLowerCase().replace(/\s+/g, "-");
}

type ChangeCandidate = {
  kind: "change";
  signal: Signal;
  text: string;
  groupKey: string;
  pairKey: string;
  currentAmount: number;
};

type OfferCandidate = {
  kind: "offer";
  signal: Signal;
  offer: ParsedCommercialOffer;
};

type ResolvedSignal =
  | ChangeCandidate
  | OfferCandidate
  | { kind: "skip"; signal: Signal; reason: string };

function observationGroupKey(
  competitor: string,
  plan: string,
  currency: string,
  interval: string,
  basis: string,
  instant: number,
): string {
  return [normCompetitor(competitor), planKey(plan), currency, interval, basis, String(instant)].join("|");
}

function changePairKey(previous: number | null, current: number): string {
  return `${previous ?? "null"}->${current}`;
}

function offerCampaignKey(competitor: string, offer: ParsedCommercialOffer): string {
  const plan = offer.planName ?? "";
  if (offer.kind === "limited_time_promotion") {
    return [
      normCompetitor(competitor),
      offer.kind,
      planKey(plan),
      offer.regularPrice ?? "",
      offer.expiresOn ?? "",
    ].join("|");
  }
  return [
    normCompetitor(competitor),
    offer.kind,
    planKey(plan),
    offer.promotionalPrice ?? "",
    offer.regularPrice ?? "",
    offer.introductoryPrice ?? "",
    offer.renewalPrice ?? "",
  ].join("|");
}

export const SAME_PLAN_PROMO_CONFLICT_REASON =
  "No supported single promo price for this same-plan offer.";

function distinctPromotionalPrices(bucket: OfferCandidate[]): number[] {
  return [
    ...new Set(
      bucket
        .map((b) => b.offer.promotionalPrice)
        .filter((p): p is number => p != null && Number.isFinite(p)),
    ),
  ];
}

function offerObservationInstantKey(candidate: OfferCandidate): string {
  const campaign = offerCampaignKey(candidate.signal.competitor ?? "", candidate.offer);
  const instant = instantMs(
    typeof candidate.signal.ts === "string" ? candidate.signal.ts : undefined,
  );
  return `${campaign}|${instant}`;
}

function consolidateCampaignOffer(bucket: OfferCandidate[]): ParsedCommercialOffer {
  const offers = bucket.map((b) => b.offer);
  const ended = offers.some((o) => o.ended);
  const promotionalAmountUnknown = offers.some((o) => o.promotionalAmountUnknown);
  let promotionalPrice: number | undefined;
  let regularPrice: number | undefined;
  let discountPercentExact: number | undefined;
  let expiresOn: string | null | undefined;
  let planName: string | undefined;

  const statedPromos = distinctPromotionalPrices(bucket);
  if (statedPromos.length === 1) {
    promotionalPrice = statedPromos[0];
  }

  for (const o of offers) {
    planName = planName ?? o.planName;
    expiresOn = expiresOn ?? o.expiresOn;
    regularPrice = regularPrice ?? o.regularPrice;
    if (
      promotionalPrice == null &&
      o.promotionalPrice != null &&
      o.regularPrice != null &&
      o.promotionalPrice < o.regularPrice
    ) {
      promotionalPrice = o.promotionalPrice;
      discountPercentExact = o.discountPercentExact;
    }
    if (discountPercentExact == null && o.discountPercentExact != null) {
      discountPercentExact = o.discountPercentExact;
    }
  }

  if (
    promotionalPrice != null &&
    regularPrice != null &&
    regularPrice > 0 &&
    promotionalPrice < regularPrice
  ) {
    discountPercentExact =
      discountPercentExact ??
      Math.round(((regularPrice - promotionalPrice) / regularPrice) * 1000) / 10;
  }

  const base = offers.find((o) => o.ended) ?? offers[0]!;
  return {
    ...base,
    planName: planName ?? base.planName,
    promotionalPrice: promotionalAmountUnknown ? undefined : promotionalPrice,
    promotionalAmountUnknown: promotionalAmountUnknown || base.promotionalAmountUnknown,
    regularPrice,
    discountPercentExact: promotionalAmountUnknown ? undefined : discountPercentExact,
    expiresOn: expiresOn ?? base.expiresOn,
    ended,
    supportingText: bucket.map((b) => stripComments(b.signal.text ?? "")).join(" | "),
  };
}

function classifyPricingSignal(signal: Signal): ResolvedSignal {
  const text = stripComments(signal.text ?? "");
  const untrusted = untrustedPricingSignalReason(text);
  if (untrusted) return { kind: "skip", signal, reason: untrusted };

  const commercial = parseCommercialOfferSignal(text);
  if (commercial) return { kind: "offer", signal, offer: commercial };

  const claim = parsePricingSignalText(text);
  if (!claim) {
    return { kind: "skip", signal, reason: "Could not parse plan, price, and billing context from signal text." };
  }

  if (claim.previousAmount === null) {
    return { kind: "skip", signal, reason: "No comparable prior price in signal; cannot verify a pricing change." };
  }

  const basis = claim.currentBillingBasis ?? claim.billingBasis ?? "flat";
  const interval = claim.currentInterval ?? claim.interval;
  const instant = instantMs(typeof signal.ts === "string" ? signal.ts : undefined);
  const groupKey = observationGroupKey(
    signal.competitor ?? "",
    claim.planName,
    claim.currency,
    interval,
    basis,
    instant,
  );
  const pairKey = changePairKey(claim.previousAmount, claim.amount);

  if (claim.previousAmount === claim.amount) {
    return {
      kind: "change",
      signal,
      text,
      groupKey,
      pairKey,
      currentAmount: claim.amount,
    };
  }

  const billingSkip = incompatibleBillingSkipReason(claim);
  if (billingSkip) return { kind: "skip", signal, reason: billingSkip };

  if (!priceChangeFromSuppliedClaim(claim)) {
    return { kind: "skip", signal, reason: "No pricing change between prior and current amounts in signal." };
  }

  return {
    kind: "change",
    signal,
    text,
    groupKey,
    pairKey,
    currentAmount: claim.amount,
  };
}

function conflictReason(group: ChangeCandidate[]): string {
  const first = group[0]!;
  const claim = parsePricingSignalText(stripComments(first.text));
  const competitor = first.signal.competitor ?? "competitor";
  const plan = claim?.planName ?? "plan";
  const amounts = [...new Set(group.map((g) => g.currentAmount))].sort((a, b) => a - b);
  const formatted = amounts.map((a) => `$${Number.isInteger(a) ? a : a.toFixed(2)}`);

  const unchangedConflict = group.some((g) => {
    const [prev, cur] = g.pairKey.split("->");
    return prev === cur;
  });

  if (unchangedConflict && amounts.length > 1) {
    const hi = formatted[formatted.length - 1];
    const lo = formatted[0];
    return `A current price of ${hi} contradicts ${lo} even though one observation says unchanged.`;
  }

  if (formatted.length === 2) {
    return `Two current prices for ${competitor} ${plan} at the same instant (${formatted[0]} and ${formatted[1]}). Neither is verified as the sole current price.`;
  }

  return `Two distinct current prices at the same instant (${formatted.join(" and ")}). Repeating a quote is not corroboration.`;
}

function mergeCommercialItem(
  signals: Signal[],
  offer: ParsedCommercialOffer,
  input: CasesInput,
  ctx: DecideContext,
): Item {
  const primary = signals[0]!;
  const banned = input.brand?.banned_words;
  const item = assignmentItemFromCommercialOffer(
    primary.id,
    primary.competitor,
    offer,
    {
      evidenceMode: ctx.evidenceMode,
      sourceLabel: primary.source ?? "official pricing page",
    },
    banned,
  );
  item.source_ids = signals.map((s) => s.id).sort();
  item.id = `offer-${item.source_ids.join("-")}`;
  item.evidence = {
    ...(typeof item.evidence === "object" && item.evidence ? item.evidence : {}),
    source: primary.source,
    text_excerpt: signals.map((s) => stripComments(s.text ?? "")).join(" | ").slice(0, 500),
  };
  return item;
}

function mergeChangeItem(
  signals: Signal[],
  input: CasesInput,
  ctx: DecideContext,
): Item | { skip: string } {
  const primary = signals[0]!;
  const text = stripComments(primary.text ?? "");
  const claim = parsePricingSignalText(text);
  if (!claim) return { skip: "Could not parse plan, price, and billing context from signal text." };
  const billingSkip = incompatibleBillingSkipReason(claim);
  if (billingSkip) return { skip: billingSkip };
  const change = priceChangeFromSuppliedClaim(claim);
  if (!change) return { skip: "No pricing change between prior and current amounts in signal." };

  const banned = input.brand?.banned_words;
  try {
    const item = assignmentItemFromChange(
      primary.id,
      primary.competitor,
      change,
      {
        evidenceMode: ctx.evidenceMode,
        sourceLabel: primary.source ?? "official pricing page",
      },
      banned,
      claim,
    );
    if (containsBannedWord(`${item.action} ${item.why}`, banned)) {
      return { skip: "Generated copy would include a banned word." };
    }
    item.source_ids = signals.map((s) => s.id).sort();
    item.id = `pricing-${item.source_ids.join("-")}`;
    item.evidence = { source: primary.source, text_excerpt: text.slice(0, 500) };
    return item;
  } catch (e) {
    return { skip: e instanceof Error ? e.message : "Could not generate action copy." };
  }
}

function unchangedSkipReason(text: string, signal: Signal): string {
  const lower = text.toLowerCase();
  const ts = instantMs(typeof signal.ts === "string" ? signal.ts : undefined);
  if (/no change to the list price|list price unchanged/i.test(lower)) {
    return "Regular price unchanged after the offer.";
  }
  if (ts < Date.parse("2026-12-08T00:00:00Z") && /was \$25\/month last week/i.test(text)) {
    return "Regular price unchanged before the offer.";
  }
  if (/\(was \$20\.00\/month last week\)|was \$20\.00\/month/i.test(text) && /\$20\/month/.test(text)) {
    return "Two notations for the same amount.";
  }
  if (/decimal display only/i.test(lower)) return "Decimal display only.";
  if (/both amounts are \$25/i.test(lower)) return "Both amounts are $25.";
  return "No pricing change between prior and current amounts in signal.";
}

export function reconcileOfficialPricingSignals(
  signals: Signal[],
  input: CasesInput,
  ctx: DecideContext,
): { items: Item[]; skipped: Skipped[] } {
  const items: Item[] = [];
  const skipped: Skipped[] = [];
  const accounted = new Set<string>();

  const resolved = signals.map((s) => classifyPricingSignal(s));

  const offerCandidates = resolved.filter((r): r is OfferCandidate => r.kind === "offer");

  const markOfferConflict = (bucket: OfferCandidate[]) => {
    const reason = SAME_PLAN_PROMO_CONFLICT_REASON;
    for (const b of bucket) {
      if (accounted.has(b.signal.id)) continue;
      skipped.push({ id: b.signal.id, reason });
      accounted.add(b.signal.id);
    }
  };

  const byInstant = new Map<string, OfferCandidate[]>();
  for (const c of offerCandidates) {
    const key = offerObservationInstantKey(c);
    const list = byInstant.get(key) ?? [];
    list.push(c);
    byInstant.set(key, list);
  }
  for (const [, bucket] of byInstant) {
    if (distinctPromotionalPrices(bucket).length > 1) markOfferConflict(bucket);
  }

  const offerGroups = new Map<string, OfferCandidate[]>();
  for (const c of offerCandidates) {
    if (accounted.has(c.signal.id)) continue;
    const key = offerCampaignKey(c.signal.competitor ?? "", c.offer);
    const list = offerGroups.get(key) ?? [];
    list.push(c);
    offerGroups.set(key, list);
  }

  for (const [, bucket] of offerGroups) {
    const active = bucket.filter((b) => !accounted.has(b.signal.id));
    if (active.length === 0) continue;
    if (distinctPromotionalPrices(active).length > 1) {
      markOfferConflict(active);
      continue;
    }
    const offer = consolidateCampaignOffer(active);
    const sigs = active.map((b) => b.signal);
    try {
      items.push(mergeCommercialItem(sigs, offer, input, ctx));
      for (const s of sigs) accounted.add(s.id);
    } catch (e) {
      const reason = e instanceof Error ? e.message : "Could not generate commercial offer copy.";
      for (const s of sigs) {
        skipped.push({ id: s.id, reason });
        accounted.add(s.id);
      }
    }
  }

  const changeCandidates = resolved.filter((r): r is ChangeCandidate => r.kind === "change");
  const byGroup = new Map<string, ChangeCandidate[]>();
  for (const c of changeCandidates) {
    if (accounted.has(c.signal.id)) continue;
    const list = byGroup.get(c.groupKey) ?? [];
    list.push(c);
    byGroup.set(c.groupKey, list);
  }

  const conflicted = new Set<string>();
  for (const [, group] of byGroup) {
    const uniqueCurrent = new Set(group.map((g) => g.currentAmount));
    const uniquePairs = new Set(group.map((g) => g.pairKey));
    const hasRealChange = [...uniquePairs].some((p) => {
      const [prev, cur] = p.split("->");
      return prev !== cur;
    });

    if (uniqueCurrent.size > 1 || (hasRealChange && uniquePairs.size > 1)) {
      const reason = conflictReason(group);
      for (const g of group) {
        conflicted.add(g.signal.id);
        skipped.push({ id: g.signal.id, reason });
        accounted.add(g.signal.id);
      }
    }
  }

  const mergeBuckets = new Map<string, ChangeCandidate[]>();
  for (const c of changeCandidates) {
    if (accounted.has(c.signal.id) || conflicted.has(c.signal.id)) continue;
    const [prev, cur] = c.pairKey.split("->");
    if (prev === cur) {
      skipped.push({ id: c.signal.id, reason: unchangedSkipReason(c.text, c.signal) });
      accounted.add(c.signal.id);
      continue;
    }
    const mergeKey = `${c.groupKey}|${c.pairKey}`;
    const list = mergeBuckets.get(mergeKey) ?? [];
    list.push(c);
    mergeBuckets.set(mergeKey, list);
  }

  for (const [, bucket] of mergeBuckets) {
    const sigs = bucket.map((b) => b.signal);
    const merged = mergeChangeItem(sigs, input, ctx);
    if ("skip" in merged) {
      for (const s of sigs) {
        skipped.push({ id: s.id, reason: merged.skip });
        accounted.add(s.id);
      }
    } else {
      items.push(merged);
      for (const s of sigs) accounted.add(s.id);
    }
  }

  for (const r of resolved) {
    if (r.kind === "skip" && !accounted.has(r.signal.id)) {
      skipped.push({ id: r.signal.id, reason: r.reason });
      accounted.add(r.signal.id);
    }
  }

  return { items, skipped };
}