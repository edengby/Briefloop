export type CommercialOfferKind =
  | "annual_billing_discount"
  | "eligibility_discount"
  | "limited_time_promotion"
  | "introductory_offer"
  | "standing_commercial_offer";

export type ParsedCommercialOffer = {
  kind: CommercialOfferKind;
  planName?: string;
  /** Inclusive upper bound when copy says "up to X%". */
  discountPercentMax?: number;
  /** Exact discount when regular and promotional prices are both stated. */
  discountPercentExact?: number;
  promotionalPrice?: number;
  /** Closure copy states the deal ended but no promotional amount was captured. */
  promotionalAmountUnknown?: boolean;
  regularPrice?: number;
  introductoryPrice?: number;
  renewalPrice?: number;
  ended?: boolean;
  currency: string;
  interval: string;
  expiresOn?: string | null;
  eligibility?: string;
  supportingText: string;
};

function normalize(text: string): string {
  return text.replace(/<!--[\s\S]*?-->/g, "").replace(/\s+/g, " ").trim();
}

function parseAmount(raw: string): number | null {
  const n = Number(raw.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function currencyFromText(text: string): string {
  if (/€|EUR/i.test(text)) return "EUR";
  if (/£|GBP/i.test(text)) return "GBP";
  return "USD";
}

/** Parse regular vs promotional $/month roles in closure copy (regular-first or promo-first). */
export function parsePromotionClosureAmounts(normalized: string): {
  promotionalPrice: number | null;
  regularPrice: number | null;
} {
  const regularMatch = normalized.match(
    /regular price is\s+(?:US\$|\$)\s*(\d[\d,.]*)\s*\/\s*month/i,
  );
  const regularPrice = regularMatch?.[1] ? parseAmount(regularMatch[1]) : null;

  const promoPatterns = [
    /temporary offer at\s+(?:US\$|\$)\s*(\d[\d,.]*)\s*\/\s*month/i,
    /(?:the\s+)?(?:US\$|\$)\s*(\d[\d,.]*)\s*\/\s*month\s+temporary offer/i,
    /temporary offer[^.]{0,80}?(?:US\$|\$)\s*(\d[\d,.]*)\s*\/\s*month/i,
    /(?:US\$|\$)\s*(\d[\d,.]*)\s*\/\s*month\s+temporary/i,
    /promotion:\s*(?:\w+\s+)?(?:US\$|\$)\s*(\d[\d,.]*)\s*\/\s*month/i,
  ];
  let promotionalPrice: number | null = null;
  for (const re of promoPatterns) {
    const m = normalized.match(re);
    if (m?.[1]) {
      const amt = parseAmount(m[1]);
      if (amt !== null) {
        promotionalPrice = amt;
        break;
      }
    }
  }

  const monthAmounts = [...normalized.matchAll(/(?:US\$|\$)\s*(\d[\d,.]*)\s*\/\s*month/gi)]
    .map((m) => parseAmount(m[1] ?? ""))
    .filter((n): n is number => n !== null);

  if (regularPrice != null && promotionalPrice === null && monthAmounts.length >= 2) {
    promotionalPrice = monthAmounts.find((a) => a !== regularPrice) ?? null;
  }
  if (
    regularPrice != null &&
    promotionalPrice !== null &&
    promotionalPrice === regularPrice &&
    monthAmounts.length >= 2
  ) {
    promotionalPrice = monthAmounts.find((a) => a !== regularPrice) ?? promotionalPrice;
  }

  return { promotionalPrice, regularPrice };
}

function parseMonthDayYear(text: string): string | null {
  const m = text.match(
    /\b(?:until|through|expires?|ending|ended on)\s+([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})\b/i,
  );
  if (!m) return null;
  const month = new Date(`${m[1]} 1, ${m[3]}`).getMonth();
  if (Number.isNaN(month)) return null;
  const day = Number(m[2]);
  const year = Number(m[3]);
  const d = new Date(Date.UTC(year, month, day, 23, 59, 59));
  return d.toISOString().slice(0, 10);
}

/** Classify standing offers and promotions from official pricing signal copy (no historical price required). */
export function parseCommercialOfferSignal(text: string): ParsedCommercialOffer | null {
  const normalized = normalize(text);
  if (!normalized || normalized.length < 12) return null;

  const lower = normalized.toLowerCase();

  if (/introductory offer/i.test(lower) && /first month/i.test(lower)) {
    const plan = normalized.match(/\b(Pro|Business|Teams|Core|Free|Starter|Enterprise)\b/i)?.[1];
    const intro = normalized.match(
      /(?:US\$|\$)\s*(\d[\d,.]*)\s+for the first month/i,
    );
    const renewal = normalized.match(/then renews? at\s+(?:US\$|\$)\s*(\d[\d,.]*)/i);
    const introAmt = intro?.[1] ? parseAmount(intro[1]) : null;
    const renewAmt = renewal?.[1] ? parseAmount(renewal[1]) : null;
    if (introAmt === null) return null;
    return {
      kind: "introductory_offer",
      planName: plan ? plan.charAt(0).toUpperCase() + plan.slice(1).toLowerCase() : undefined,
      introductoryPrice: introAmt,
      renewalPrice: renewAmt ?? undefined,
      currency: currencyFromText(normalized),
      interval: "monthly",
      expiresOn: /no campaign end date|no end date/i.test(lower) ? null : undefined,
      eligibility: /new customers? only/i.test(lower) ? "new customers only" : "new customers",
      supportingText: normalized,
    };
  }

  const promoAmountMissing = /promotional amount was not captured|promotional (?:price )?was not captured|promo(?:tional)? amount unknown/i.test(
    lower,
  );
  const promotionClosure =
    (/temporary offer ended|offer ended on/i.test(lower) ||
      (/temporary offer at/i.test(lower) && /ended on/i.test(lower))) &&
    (/regular price/i.test(lower) || /no change to the list price/i.test(lower));

  if (promotionClosure) {
    const plan = normalized.match(/\b(Pro|Business|Teams|Core|Free|Starter|Enterprise)\b/i)?.[1];
    const { promotionalPrice: promoAmt, regularPrice: regAmt } =
      parsePromotionClosureAmounts(normalized);
    let discountPercentExact: number | undefined;
    if (promoAmt !== null && regAmt !== null && regAmt > 0 && promoAmt < regAmt) {
      discountPercentExact = Math.round(((regAmt - promoAmt) / regAmt) * 1000) / 10;
    }
    const promotionalAmountUnknown = promoAmountMissing && promoAmt === null;
    return {
      kind: "limited_time_promotion",
      planName: plan ? plan.charAt(0).toUpperCase() + plan.slice(1).toLowerCase() : undefined,
      promotionalPrice: promotionalAmountUnknown ? undefined : (promoAmt ?? undefined),
      promotionalAmountUnknown,
      regularPrice: regAmt ?? undefined,
      discountPercentExact: promotionalAmountUnknown ? undefined : discountPercentExact,
      currency: currencyFromText(normalized),
      interval: "monthly",
      expiresOn:
        parseMonthDayYear(normalized) ??
        parseMonthDayYear(
          `ended on ${normalized.match(/ended on\s+([^.;]+)/i)?.[1] ?? ""}`,
        ),
      ended: true,
      supportingText: normalized,
    };
  }

  if (/temporary\s+promotion/i.test(normalized)) {
    const plan = normalized.match(/\b(Pro|Business|Teams|Core|Free|Starter|Enterprise)\b/i)?.[1];
    const promo = normalized.match(
      /(?:promotion:\s*)?(?:\w+\s+)?(?:US\$|\$)\s*(\d[\d,.]*)\s*\/\s*month/i,
    );
    const regular = normalized.match(/regular\s+price\s+(?:US\$|\$)\s*(\d[\d,.]*)\s*\/\s*month/i);
    const promoAmt = promo?.[1] ? parseAmount(promo[1]) : null;
    const regAmt = regular?.[1] ? parseAmount(regular[1]) : null;
    if (promoAmt === null) return null;
    let discountPercentExact: number | undefined;
    if (regAmt !== null && regAmt > 0 && promoAmt < regAmt) {
      discountPercentExact = Math.round(((regAmt - promoAmt) / regAmt) * 1000) / 10;
    }
    return {
      kind: "limited_time_promotion",
      planName: plan ? plan.charAt(0).toUpperCase() + plan.slice(1).toLowerCase() : undefined,
      promotionalPrice: promoAmt,
      regularPrice: regAmt ?? undefined,
      discountPercentExact,
      currency: currencyFromText(normalized),
      interval: "monthly",
      expiresOn: parseMonthDayYear(normalized),
      supportingText: normalized,
    };
  }

  if (/student/i.test(lower) && /up to\s+(\d{1,3})\s*%/i.test(normalized)) {
    const pct = Number(normalized.match(/up to\s+(\d{1,3})\s*%/i)?.[1]);
    const plan = normalized.match(/\b(Pro|Business|Teams|Lovable)\b/i)?.[1];
    return {
      kind: "eligibility_discount",
      planName: plan && plan.toLowerCase() !== "lovable" ? plan : "Pro",
      discountPercentMax: Number.isFinite(pct) ? pct : undefined,
      eligibility: /verified students/i.test(normalized)
        ? "verified students"
        : "student eligibility required",
      currency: currencyFromText(normalized),
      interval: "monthly",
      expiresOn: /no end date/i.test(lower) ? null : undefined,
      supportingText: normalized,
    };
  }

  if (/save up to\s+(\d{1,3})\s*%/i.test(normalized) && /yearly|annual/i.test(lower)) {
    const pct = Number(normalized.match(/save up to\s+(\d{1,3})\s*%/i)?.[1]);
    return {
      kind: "annual_billing_discount",
      discountPercentMax: Number.isFinite(pct) ? pct : undefined,
      currency: currencyFromText(normalized),
      interval: "annual",
      expiresOn: /offer dates not shown|not shown/i.test(lower) ? null : undefined,
      supportingText: normalized,
    };
  }

  if (/standing|subscription discount/i.test(lower) && /%/.test(normalized)) {
    const pct = normalized.match(/(\d{1,3})\s*%/)?.[1];
    return {
      kind: "standing_commercial_offer",
      discountPercentMax: pct ? Number(pct) : undefined,
      currency: currencyFromText(normalized),
      interval: lower.includes("annual") || lower.includes("year") ? "annual" : "monthly",
      supportingText: normalized,
    };
  }

  return null;
}