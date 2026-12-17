import { anchorCitationExcerpt } from "@/src/core/capture-citation";

function normalizeWs(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function priceTokens(price: number): string[] {
  const variants = [
    `$${price}`,
    `$${price.toFixed(2)}`,
    String(price),
    String(Math.round(price)),
  ];
  if (price >= 1000) {
    variants.push(`$${price.toLocaleString("en-US")}`);
  }
  return [...new Set(variants)];
}

export function modelPriceInEvidence(price: number, evidence: string): boolean {
  const flat = normalizeWs(evidence);
  return priceTokens(price).some((t) => flat.includes(t));
}

export function modelPlanInEvidence(planName: string, evidence: string): boolean {
  const n = planName.toLowerCase().trim();
  if (n.length < 2) return false;
  return normalizeWs(evidence).toLowerCase().includes(n);
}

export function quoteSubstringInCapture(quote: string, captureBlob: string, minLen = 8): boolean {
  const q = normalizeWs(quote);
  if (q.length < minLen) return false;
  const flat = normalizeWs(captureBlob);
  const head = q.slice(0, Math.min(80, q.length));
  return flat.includes(head);
}

/**
 * Attest model evidence without re-extracting prices: verbatim quote, anchored excerpt, or cited block contains plan + price.
 */
export function attestModelEvidence(opts: {
  quote: string;
  captureBlob: string;
  renderedText: string;
  planName: string;
  price: number;
  blockEvidence: string;
}): { ok: true; method: string } | { ok: false; reason: string } {
  const quote = opts.quote.trim();
  if (quote.length < 8) {
    return { ok: false, reason: "missing evidence quote from model" };
  }

  if (quoteSubstringInCapture(quote, opts.captureBlob)) {
    return { ok: true, method: "quote_substring" };
  }

  if (opts.blockEvidence) {
    if (
      modelPlanInEvidence(opts.planName, opts.blockEvidence) &&
      modelPriceInEvidence(opts.price, opts.blockEvidence)
    ) {
      return { ok: true, method: "evidence_block_plan_price" };
    }
    if (!quoteSubstringInCapture(quote, opts.blockEvidence, 8)) {
      return { ok: false, reason: "model evidence quote not in cited evidence block" };
    }
    return { ok: true, method: "quote_in_block" };
  }

  const anchored = anchorCitationExcerpt(opts.renderedText, {
    evidenceSnippet: quote,
    planName: opts.planName,
  });
  if (
    anchored &&
    quoteSubstringInCapture(quote, opts.renderedText, 12) &&
    modelPriceInEvidence(opts.price, opts.captureBlob)
  ) {
    return { ok: true, method: "anchored_excerpt" };
  }

  return { ok: false, reason: "model evidence quote not found in capture" };
}