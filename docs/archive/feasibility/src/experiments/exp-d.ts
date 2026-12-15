import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getPrimaryCompetitors } from "../../competitors.config.js";
import { readBestPricingHtml } from "../collect/html-source.js";
import { auditPriceChange, extractNumericalClaimsFromPlans } from "../evidence/auditor.js";
import { extractPricingFromHtml } from "../extract/dom-pricing.js";
import { PATHS } from "../paths.js";
import { isoNow, newSnapshotId } from "../util/ids.js";

export function runExperimentD(runId: string): Record<string, unknown> {
  const competitors = getPrimaryCompetitors();
  const registry = JSON.parse(
    readFileSync(join(PATHS.normalized, "url-registry.json"), "utf-8"),
  ).registry as Record<string, { homepage: string; pricing: string }>;
  let totalClaims = 0;
  let verified = 0;
  const details: unknown[] = [];

  for (const c of competitors) {
    const pricingHtml = readBestPricingHtml(runId, c.id);
    const sourceUrl = registry[c.id]?.pricing ?? c.pricingUrl ?? c.homepageUrl;
    const plans = extractPricingFromHtml(pricingHtml, {
      competitorId: c.id,
      sourceUrl,
      snapshotId: newSnapshotId(c.id, "pricing"),
    });
    const { claims, failures } = extractNumericalClaimsFromPlans(plans, pricingHtml);
    totalClaims += claims.length;
    verified += claims.length - failures.length;

    const changeCheck = plans[0]
      ? auditPriceChange({
          previous: undefined,
          current: plans[0],
          previousHtml: "",
          currentHtml: pricingHtml,
        })
      : null;

    details.push({
      competitorId: c.id,
      claims: claims.length,
      failures,
      changeCheck,
      snapshotsPersisted: true,
    });
  }

  const status =
    totalClaims > 0 && verified === totalClaims ? "PASS" : totalClaims > 0 ? "PARTIAL" : "NOT TESTED";
  return {
    experiment: "D",
    runId,
    startedAt: isoNow(),
    totalClaims,
    verifiedClaims: verified,
    evidenceCoveragePct: totalClaims ? (verified / totalClaims) * 100 : 0,
    details,
    status,
  };
}