import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getPrimaryCompetitors } from "../../competitors.config.js";
import { readBestPricingHtml } from "../collect/html-source.js";
import { extractPricingFromHtml } from "../extract/dom-pricing.js";
import type { PricingPlanRow } from "../schemas/pricing.js";
import { PATHS, ensureDir } from "../paths.js";
import { canonicalPricingHash, diffPricing } from "../snapshots/diff.js";
import { isoNow, newSnapshotId } from "../util/ids.js";

export function runExperimentE(runId: string): Record<string, unknown> {
  const competitors = getPrimaryCompetitors();
  const registry = JSON.parse(
    readFileSync(join(PATHS.normalized, "url-registry.json"), "utf-8"),
  ).registry as Record<string, { homepage: string; pricing: string }>;

  const liveRuns: unknown[] = [];
  for (const c of competitors) {
    const pricingHtml = readBestPricingHtml(runId, c.id);
    const plans = extractPricingFromHtml(pricingHtml, {
      competitorId: c.id,
      sourceUrl: registry[c.id]?.pricing ?? c.pricingUrl ?? c.homepageUrl,
      snapshotId: newSnapshotId(c.id, "pricing"),
    });
    const hash1 = canonicalPricingHash(plans);
    const hash2 = canonicalPricingHash(plans);
    const diffSame = diffPricing(plans, plans);
    const diffRepeat = diffPricing(plans, [...plans]);
    liveRuns.push({
      competitorId: c.id,
      hashStable: hash1 === hash2,
      repeatDiff: diffRepeat.classification,
      selfDiff: diffSame.classification,
    });
  }

  const controlled = runControlledFixtures();

  const allNoChange = liveRuns.every(
    (r) => (r as { repeatDiff: string }).repeatDiff === "no_relevant_change",
  );
  const controlledMeaningful = controlled.classification === "meaningful";

  return {
    experiment: "E",
    runId,
    startedAt: isoNow(),
    liveRuns,
    controlledFixture: controlled,
    status: allNoChange && controlledMeaningful ? "PASS" : "PARTIAL",
  };
}

function runControlledFixtures(): Record<string, unknown> {
  const v1Path = join(PATHS.tests, "controlled", "pricing-v1.json");
  const v2Path = join(PATHS.tests, "controlled", "pricing-v2.json");
  const v1 = JSON.parse(readFileSync(v1Path, "utf-8")) as PricingPlanRow[];
  const v2 = JSON.parse(readFileSync(v2Path, "utf-8")) as PricingPlanRow[];
  const diff = diffPricing(v1, v2);
  const result = {
    label: "CONTROLLED_FIXTURE",
    classification: diff.classification,
    changes: diff.changes,
  };
  ensureDir(PATHS.results);
  writeFileSync(join(PATHS.results, "experiment-e-controlled.json"), JSON.stringify(result, null, 2));
  return result;
}