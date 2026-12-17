export type ParsedPricingClaim = {
  planName: string;
  amount: number;
  currency: string;
  /** Current (payable) billing interval. */
  interval: string;
  currentInterval: string;
  previousInterval: string | null;
  previousCurrency: string | null;
  previousAmount: number | null;
  billingBasis?: "flat" | "per_seat";
  currentBillingBasis?: "flat" | "per_seat";
  previousBillingBasis?: "flat" | "per_seat";
  /** How the customer is billed when copy states billed monthly/annually. */
  billingCommitment?: "monthly" | "annual" | "unknown";
  currentBillingCommitment?: "monthly" | "annual" | "unknown";
  previousBillingCommitment?: "monthly" | "annual" | "unknown";
};

const MONEY_RE =
  /(?:US\$|USD\s*|€|EUR\s*|£|GBP\s*|\$)\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)|(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)\s*(?:USD|EUR|GBP)/gi;

const KNOWN_PLANS =
  /\b(Free|Starter|Pro|Business|Teams|Team|Core|Enterprise|Hobby|Builder)\b/gi;

const UNCHANGED_RE =
  /\b(no\s+change|unchanged|same\s+price|remains?|still\s+(?:at\s+)?|unchanged\s+from)\b/i;

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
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

function currencyForAmount(text: string, amount: number): string {
  const amt = amount.toString().replace(".", "\\.");
  const sym = text.match(
    new RegExp(`((?:US\\$|\\$|€|£)|EUR\\s*|USD\\s*|GBP\\s*)\\s*${amt}`, "i"),
  )?.[1];
  if (sym) {
    const s = sym.toUpperCase();
    if (s.includes("EUR") || s.includes("€")) return "EUR";
    if (s.includes("GBP") || s.includes("£")) return "GBP";
    return "USD";
  }
  return currencyFromText(text);
}

function intervalAdjacentToAmount(text: string, amount: number): string | null {
  const amt = String(amount);
  const patterns = [
    new RegExp(`(?:US\\$|\\$)\\s*${amt.replace(".", "\\.")}\\s*\\/\\s*(month|mo|year|yr)\\b`, "i"),
    new RegExp(`${amt.replace(".", "\\.")}\\s*\\/\\s*(month|mo|year|yr)\\b`, "i"),
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m?.[1]) return /^m/i.test(m[1]) ? "monthly" : "annual";
  }
  return null;
}

function intervalFromSlice(text: string, amount?: number): string | null {
  if (amount != null) {
    const adj = intervalAdjacentToAmount(text, amount);
    if (adj) return adj;
  }
  const t = text.toLowerCase();
  if (/(?:\/|\bper\s*)(?:yr|year|annual|annually)\b/.test(t)) return "annual";
  if (/\b(?:monthly|\/mo|\/month|per\s+month)\b/.test(t)) return "monthly";
  return null;
}

function wasClause(text: string): string | null {
  const paren = text.match(/\(was\s+[^)]+\)/i);
  if (paren) return paren[0];
  const bare = text.match(/\bwas\s+[^.;,)]+/i);
  return bare ? bare[0] : null;
}

function sliceForAmountHit(text: string, hit: MoneyHit, excludeWas = false): string {
  if (excludeWas) {
    const w = wasClause(text);
    if (w && hit.index >= text.indexOf(w) && hit.index <= text.indexOf(w) + w.length) {
      return hit.slice;
    }
  }
  return hit.slice;
}

function billingBasisFromContext(text: string): "flat" | "per_seat" | undefined {
  if (/\bper\s+(?:paid\s+)?seat\b|\/\s*seat\b|paid\s+seat/i.test(text)) return "per_seat";
  if (/\bflat\b/i.test(text)) return "flat";
  return undefined;
}

function billingCommitmentFromContext(text: string): "monthly" | "annual" | "unknown" {
  const t = text.toLowerCase();
  if (/\bbilled\s+annually\b|\bannual\s+billing\b/.test(t)) return "annual";
  if (/\bbilled\s+monthly\b|\bmonthly\s+billing\b/.test(t)) return "monthly";
  return "unknown";
}

type MoneyHit = { amount: number; index: number; slice: string };

function findMoneyHits(text: string): MoneyHit[] {
  const hits: MoneyHit[] = [];
  let m: RegExpExecArray | null;
  const re = new RegExp(MONEY_RE.source, "gi");
  while ((m = re.exec(text)) !== null) {
    const raw = m[1] ?? m[2];
    if (!raw) continue;
    const amount = parseAmount(raw);
    if (amount === null) continue;
    const start = Math.max(0, m.index - 40);
    const end = Math.min(text.length, m.index + m[0].length + 40);
    hits.push({ amount, index: m.index, slice: text.slice(start, end) });
  }
  return hits;
}

function inferPlanName(text: string): string | null {
  const planBefore = text.match(
    /\b([A-Za-z][A-Za-z0-9+]*)\s+plan\b/i,
  );
  if (planBefore?.[1]) return planBefore[1].charAt(0).toUpperCase() + planBefore[1].slice(1).toLowerCase();

  const listed = text.match(/\b([A-Za-z][A-Za-z0-9+]*)\s+plan\s+listed\b/i);
  if (listed?.[1]) return listed[1].charAt(0).toUpperCase() + listed[1].slice(1).toLowerCase();

  const namedTier = text.match(/\b([A-Za-z][A-Za-z0-9+]*)\s+tier\b/i);
  if (namedTier?.[1]) {
    return namedTier[1].charAt(0).toUpperCase() + namedTier[1].slice(1).toLowerCase();
  }

  const tier = [...text.matchAll(KNOWN_PLANS)][0];
  if (tier?.[1]) return tier[1].charAt(0).toUpperCase() + tier[1].slice(1).toLowerCase();

  return null;
}

function planInSlice(planName: string, slice: string): boolean {
  return new RegExp(`\\b${planName.replace(/[.+]/g, "\\$&")}\\b`, "i").test(slice);
}

function extractPreviousAmount(text: string, planName: string): number | null {
  const moneyPrefix = "(?:US\\$|\\$|€|£|EUR\\s*|USD\\s*|GBP\\s*)";
  const patterns = [
    new RegExp(`\\(was\\s+${moneyPrefix}?\\s*(\\d[\\d,.]*)(?:\\/\\s*seat)?[^)]*\\)`, "i"),
    new RegExp(`\\bwas\\s+${moneyPrefix}?\\s*(\\d[\\d,.]*)(?:\\/\\s*seat)?`, "i"),
    /\b(?:previously|formerly)\b[^.;]{0,140}?(?:cost(?:s|ed)?\s+)?(?:US\$|\$|€|£)?\s*(\d[\d,.]*)/i,
    /\b(?:increased|decreased|raised|lowered)\s+from\s+(?:US\$|\$|€|£)?\s*(\d[\d,.]*)/i,
    /\bfrom\s+(?:US\$|\$|€|£)?\s*(\d[\d,.]*)\s+(?:to|→)/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m?.[1]) {
      const amt = parseAmount(m[1]);
      if (amt !== null) return amt;
    }
  }

  const toFrom = text.match(
    /\bfrom\s+(?:US\$|\$|€|£)?\s*(\d[\d,.]*)\s+to\s+(?:US\$|\$|€|£)?\s*(\d[\d,.]*)/i,
  );
  if (toFrom?.[1]) {
    const amt = parseAmount(toFrom[1]);
    if (amt !== null) return amt;
  }

  if (UNCHANGED_RE.test(text)) {
    const hits = findMoneyHits(text);
    const linked = hits.filter((h) => planInSlice(planName, h.slice));
    if (linked.length >= 1) return linked[0]!.amount;
  }

  return null;
}

function extractCurrentAmount(text: string, planName: string, previous: number | null): number | null {
  const toFrom = text.match(
    /\bfrom\s+(?:US\$|\$|€|£)?\s*(\d[\d,.]*)\s+to\s+(?:US\$|\$|€|£)?\s*(\d[\d,.]*)/i,
  );
  if (toFrom?.[2]) {
    return parseAmount(toFrom[2]);
  }

  const now = text.match(/\bnow\s+(?:US\$|\$|€|£)?\s*(\d[\d,.]*)/i);
  if (now?.[1]) return parseAmount(now[1]);

  const tierNow = text.match(
    /\b(?:tier|plan)\s+is\s+now\s+(?:US\$|\$|€|£)?\s*(\d[\d,.]*)/i,
  );
  if (tierNow?.[1]) return parseAmount(tierNow[1]);

  const shown = text.match(
    /\b(?:shown\s+at|listed\s+at|priced\s+at|is|at)\s+(?:US\$|\$|€|£)?\s*(\d[\d,.]*)/i,
  );
  if (shown?.[1]) return parseAmount(shown[1]);

  const hits = findMoneyHits(text);
  const linked = hits.filter((h) => planInSlice(planName, h.slice));
  const pool = linked.length > 0 ? linked : hits;

  if (pool.length === 0) return null;

  if (previous !== null) {
    const notPrev = pool.filter((h) => h.amount !== previous);
    if (notPrev.length === 1) return notPrev[0]!.amount;
    if (notPrev.length > 1) {
      const distinct = new Set(notPrev.map((h) => h.amount));
      if (distinct.size > 1) return null;
      return notPrev[0]!.amount;
    }
    if (UNCHANGED_RE.test(text) && pool.length >= 1) return pool[0]!.amount;
  }

  if (pool.length === 1) return pool[0]!.amount;

  const distinct = new Set(pool.map((h) => h.amount));
  if (distinct.size > 1) return null;
  return pool[0]!.amount;
}

/** Parse official pricing signal copy into a comparable claim (deterministic, conservative). */
export function parsePricingSignalText(text: string): ParsedPricingClaim | null {
  const normalized = normalizeWhitespace(text.replace(/<!--[\s\S]*?-->/g, ""));
  if (!normalized || normalized.length < 8) return null;

  if (/\bforever\b/i.test(normalized) && !/\b(was|from|previously|formerly)\b/i.test(normalized)) {
    return null;
  }

  if (/\bor\b/i.test(normalized)) {
    const amounts = new Set(findMoneyHits(normalized).map((h) => h.amount));
    if (amounts.size > 1) return null;
  }

  const planName = inferPlanName(normalized);
  if (!planName) return null;

  const distinctPlanNames = new Set(
    [...normalized.matchAll(KNOWN_PLANS)].map((m) => m[1]!.toLowerCase()),
  );
  if (distinctPlanNames.size > 1) return null;

  const previousAmount = extractPreviousAmount(normalized, planName);
  const amount = extractCurrentAmount(normalized, planName, previousAmount);
  if (amount === null) return null;

  if (previousAmount !== null && previousAmount !== amount && UNCHANGED_RE.test(normalized)) {
    return null;
  }

  const freeTransition =
    (previousAmount === 0 && amount > 0) || (previousAmount !== null && previousAmount > 0 && amount === 0);
  if (freeTransition && !/\b(was|from|previously|formerly)\b/i.test(normalized)) {
    return null;
  }

  const hits = findMoneyHits(normalized);
  const prevClause = wasClause(normalized) ?? "";
  const currentHit =
    hits.find((h) => h.amount === amount && (!prevClause || !prevClause.includes(String(amount)))) ??
    hits.find((h) => h.amount === amount);
  const previousHit = previousAmount != null ? hits.find((h) => h.amount === previousAmount) : undefined;

  const currentSlice = currentHit ? sliceForAmountHit(normalized, currentHit, true) : normalized;
  const previousSlice = prevClause || (previousHit ? previousHit.slice : normalized);

  const currentInterval =
    intervalFromSlice(currentSlice, amount) ?? intervalFromSlice(normalized, amount) ?? "monthly";
  const previousInterval =
    previousAmount !== null
      ? intervalFromSlice(previousSlice, previousAmount) ??
        intervalFromSlice(prevClause ?? previousSlice, previousAmount) ??
        null
      : null;

  const currency = currencyForAmount(normalized, amount);
  const previousCurrency =
    previousAmount !== null ? currencyForAmount(normalized, previousAmount) : null;

  const currentBillingBasis = billingBasisFromContext(currentSlice) ?? billingBasisFromContext(normalized);
  const previousBillingBasis =
    previousAmount !== null
      ? billingBasisFromContext(previousSlice) ?? billingBasisFromContext(prevClause)
      : undefined;

  const currentBillingCommitment = billingCommitmentFromContext(currentSlice);
  const previousBillingCommitment =
    previousAmount !== null
      ? billingCommitmentFromContext(previousSlice || prevClause || "")
      : "unknown";

  return {
    planName,
    amount,
    currency,
    interval: currentInterval,
    currentInterval,
    previousInterval,
    previousCurrency,
    previousAmount,
    billingBasis: currentBillingBasis,
    currentBillingBasis,
    previousBillingBasis,
    billingCommitment: currentBillingCommitment,
    currentBillingCommitment,
    previousBillingCommitment,
  };
}