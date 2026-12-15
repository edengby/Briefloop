import * as cheerio from "cheerio";
import type { EvidenceRef } from "../schemas/evidence.js";
import type { HomepageFields, PricingPlanRow } from "../schemas/pricing.js";
import { isoNow } from "../util/ids.js";

const PRICE_RE =
  /(?:US\$|\$|€|£)\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)|(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)\s*(?:USD|EUR|GBP)/gi;

function parseInterval(text: string): "monthly" | "annual" | "usage" | "unknown" {
  const t = text.toLowerCase();
  if (/\/mo|per month|monthly|\/month/.test(t)) return "monthly";
  if (/\/yr|per year|annual|yearly|\/year/.test(t)) return "annual";
  if (/credit|token|usage|per seat/.test(t)) return "usage";
  return "unknown";
}

function currencyFromText(text: string): string {
  if (text.includes("€")) return "EUR";
  if (text.includes("£")) return "GBP";
  if (/\$|USD/.test(text)) return "USD";
  return "unknown";
}

function findPlanBlocks($: cheerio.CheerioAPI): cheerio.Cheerio<cheerio.Element>[] {
  const selectors = [
    '[class*="plan"]',
    '[class*="pricing"]',
    '[class*="tier"]',
    '[data-plan]',
    "article",
    "li",
  ];
  const blocks: cheerio.Cheerio<cheerio.Element>[] = [];
  for (const sel of selectors) {
    $(sel).each((_, el) => {
      const t = $(el).text();
      if (PRICE_RE.test(t) || /free|enterprise|contact sales|custom/i.test(t)) {
        blocks.push($(el));
        PRICE_RE.lastIndex = 0;
      }
    });
    if (blocks.length >= 2) break;
  }
  return blocks.slice(0, 12);
}

const PLAN_NAMES = ["Free", "Pro", "Business", "Enterprise", "Teams", "Starter", "Hobby"] as const;

export function extractPricingFromHtml(
  html: string,
  meta: {
    competitorId: string;
    sourceUrl: string;
    snapshotId: string;
    collectedAt?: string;
  },
): PricingPlanRow[] {
  const $ = cheerio.load(html);
  $("script, style, noscript").remove();
  const collectedAt = meta.collectedAt ?? isoNow();
  const body = $("body").text().replace(/\s+/g, " ").trim();

  const priceMatches = [...body.matchAll(/(?:US\$|\$|€|£)\s*\d[\d,.]*/g)];
  if (priceMatches.length >= 2) {
    const fromNames = extractByPlanNames(body, meta, collectedAt);
    if (fromNames.length >= 2) return dedupePlans(fromNames);
  }

  const rows: PricingPlanRow[] = [];
  const blocks = findPlanBlocks($);

  if (blocks.length === 0) {
    return extractFromTextChunk(body.slice(0, 12000), meta, collectedAt, "Page body");
  }

  blocks.forEach((block, i) => {
    const text = block.text().replace(/\s+/g, " ").trim();
    if (text.length < 8) return;
    const planName =
      block.find("h1,h2,h3,h4,strong").first().text().trim() || `Plan ${i + 1}`;
    const row = rowFromText(text, planName, meta, collectedAt);
    if (row) rows.push(row);
  });

  const deduped = dedupePlans(rows);
  if (deduped.length >= 2) return deduped;
  return dedupePlans([
    ...deduped,
    ...extractByPlanNames(body, meta, collectedAt),
  ]);
}

function extractByPlanNames(
  body: string,
  meta: { competitorId: string; sourceUrl: string; snapshotId: string },
  collectedAt: string,
): PricingPlanRow[] {
  const indices: { name: string; index: number }[] = [];
  for (const plan of PLAN_NAMES) {
    const re = new RegExp(`\\b${plan}\\b`, "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(body)) !== null) {
      const before = body.slice(Math.max(0, m.index - 4), m.index);
      if (/team/i.test(before) && plan !== "Teams") continue;
      if (!indices.some((x) => x.name === plan)) {
        indices.push({ name: plan, index: m.index });
        break;
      }
    }
  }
  indices.sort((a, b) => a.index - b.index);
  const rows: PricingPlanRow[] = [];
  for (let i = 0; i < indices.length; i++) {
    const start = indices[i].index;
    const end = indices[i + 1]?.index ?? start + 700;
    const chunk = body.slice(start, Math.min(end, start + 700));
    const row = rowFromText(chunk, indices[i].name, meta, collectedAt);
    if (row) rows.push(row);
  }
  return rows;
}

function extractFromTextChunk(
  text: string,
  meta: { competitorId: string; sourceUrl: string; snapshotId: string },
  collectedAt: string,
  label: string,
): PricingPlanRow[] {
  const rows: PricingPlanRow[] = [];
  const parts = text.split(/(?=(?:Free|Pro|Team|Business|Enterprise|Starter|Hobby))/i);
  for (const part of parts) {
    if (part.length < 12) continue;
    const nameMatch = part.match(/^(Free|Pro|Team|Business|Enterprise|Starter|Hobby[^\n]{0,40})/i);
    const planName = nameMatch?.[1]?.trim() ?? label;
    const row = rowFromText(part.slice(0, 1200), planName, meta, collectedAt);
    if (row) rows.push(row);
  }
  return dedupePlans(rows);
}

function rowFromText(
  text: string,
  planName: string,
  meta: { competitorId: string; sourceUrl: string; snapshotId: string },
  collectedAt: string,
): PricingPlanRow | null {
  if (/contact sales|custom pricing|talk to sales/i.test(text) && !PRICE_RE.test(text)) {
    const exactText = text.slice(0, 240);
    const evidence = makeEvidence(meta, exactText);
    return {
      competitorId: meta.competitorId,
      planName: planName.slice(0, 80),
      price: { kind: "contact_sales", rawText: exactText },
      enterprise: /enterprise|business/i.test(planName),
      freeTier: /free/i.test(planName),
      sourceUrl: meta.sourceUrl,
      collectedAt,
      supportingText: exactText,
      evidence,
      extractionMethod: "dom",
    };
  }

  const priceMatch = text.match(
    /(?:US\$|\$|€|£)\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)(?!K)\s*(?:\/\s*mo(?:nth)?|\/\s*month|per month)?|(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)\s*(?:\/\s*mo|USD)/i,
  );
  if (!priceMatch) {
    if (
      /enterprise/i.test(planName) &&
      /book a demo|custom pricing|contact sales|platform fee/i.test(text)
    ) {
      const exactText = text.slice(0, 240);
      return {
        competitorId: meta.competitorId,
        planName: planName.slice(0, 80),
        price: { kind: "contact_sales", rawText: exactText },
        enterprise: true,
        sourceUrl: meta.sourceUrl,
        collectedAt,
        supportingText: exactText,
        evidence: makeEvidence(meta, exactText),
        extractionMethod: "dom",
      };
    }

    if (/free\b/i.test(text) && /free/i.test(planName)) {
      const exactText = text.slice(0, 240);
      return {
        competitorId: meta.competitorId,
        planName: planName.slice(0, 80),
        price: {
          kind: "known",
          amount: 0,
          currency: currencyFromText(text),
          interval: "monthly",
          rawText: "Free",
        },
        freeTier: true,
        sourceUrl: meta.sourceUrl,
        collectedAt,
        supportingText: exactText,
        evidence: makeEvidence(meta, exactText),
        extractionMethod: "dom",
      };
    }
    return null;
  }

  const rawText = priceMatch[0];
  const amount = parseFloat((priceMatch[1] ?? priceMatch[2]).replace(/,/g, ""));
  const exactText = text.slice(0, 280);
  const evidence = makeEvidence(meta, exactText.includes(rawText) ? exactText : `${rawText} — ${exactText}`);

  return {
    competitorId: meta.competitorId,
    planName: planName.slice(0, 80),
    price: {
      kind: "known",
      amount,
      currency: currencyFromText(rawText + text),
      interval: parseInterval(text),
      rawText,
    },
    freeTier: amount === 0 || /free/i.test(planName),
    enterprise: /enterprise|business/i.test(planName),
    usageLimits: /credit|token|limit/i.test(text)
      ? text.match(/[\w\s]{0,20}(?:credit|token|limit)[\w\s]{0,60}/i)?.[0]
      : undefined,
    sourceUrl: meta.sourceUrl,
    collectedAt,
    supportingText: exactText,
    evidence,
    extractionMethod: "dom",
  };
}

function makeEvidence(
  meta: { sourceUrl: string; snapshotId: string },
  exactText: string,
): EvidenceRef {
  return {
    sourceUrl: meta.sourceUrl,
    snapshotId: meta.snapshotId,
    collectedAt: isoNow(),
    exactText: exactText.slice(0, 500),
  };
}

function dedupePlans(rows: PricingPlanRow[]): PricingPlanRow[] {
  const seen = new Set<string>();
  return rows.filter((r) => {
    const key = `${r.planName}:${r.price.kind === "known" ? r.price.rawText : r.price.kind}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function extractHomepageFromHtml(
  html: string,
  meta: {
    competitorId: string;
    sourceUrl: string;
    snapshotId: string;
    collectedAt?: string;
  },
): HomepageFields {
  const $ = cheerio.load(html);
  $("script, style, noscript").remove();
  const collectedAt = meta.collectedAt ?? isoNow();
  const mk = (value: string) => ({
    value: value.slice(0, 500),
    evidence: {
      sourceUrl: meta.sourceUrl,
      snapshotId: meta.snapshotId,
      collectedAt,
      exactText: value.slice(0, 500),
    },
  });

  const h1 = $("h1").first().text().replace(/\s+/g, " ").trim();
  const sub =
    $("h1").first().next("p").text().replace(/\s+/g, " ").trim() ||
    $("h2").first().text().replace(/\s+/g, " ").trim();
  const cta = $('a[class*="cta"], a button, header a')
    .filter((_, el) => /start|try|get|sign|build|create/i.test($(el).text()))
    .first()
    .text()
    .replace(/\s+/g, " ")
    .trim();
  const features: { value: string; evidence: EvidenceRef }[] = [];
  $("main li, section li")
    .slice(0, 6)
    .each((_, el) => {
      const v = $(el).text().replace(/\s+/g, " ").trim();
      if (v.length > 10 && v.length < 200) features.push(mk(v));
    });

  const result: HomepageFields = {
    competitorId: meta.competitorId,
    sourceUrl: meta.sourceUrl,
    collectedAt,
    extractionMethod: "dom",
  };
  if (h1) result.headline = mk(h1);
  if (sub) result.subheadline = mk(sub);
  if (cta) result.primaryCta = mk(cta);
  if (h1) result.positioning = mk(h1);
  if (features.length) result.features = features;
  return result;
}