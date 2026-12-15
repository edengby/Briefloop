import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getPrimaryCompetitors } from "../../competitors.config.js";
import { readBestHomeHtml, readBestPricingHtml } from "../collect/html-source.js";
import { extractNumericalClaimsFromPlans } from "../evidence/auditor.js";
import { extractHomepageFromHtml, extractPricingFromHtml } from "../extract/dom-pricing.js";
import { hybridExtractPricing } from "../extract/llm-pricing.js";
import { PATHS, ensureDir } from "../paths.js";
import { isoNow, newSnapshotId } from "../util/ids.js";
import { isBlockedContent } from "../collect/html-source.js";

function findLatestRawRun(): string {
  if (!existsSync(PATHS.raw)) throw new Error("No raw artifacts — run experiment A first");
  const runs = readdirSync(PATHS.raw).filter((d) => d.startsWith("run-"));
  if (!runs.length) throw new Error("No raw runs found");
  return runs.sort().at(-1)!;
}

export async function runExperimentC(runIdFromA?: string): Promise<Record<string, unknown>> {
  const runId = runIdFromA ?? findLatestRawRun();
  const competitors = getPrimaryCompetitors();
  const registry = JSON.parse(
    readFileSync(join(PATHS.normalized, "url-registry.json"), "utf-8"),
  ).registry as Record<string, { homepage: string; pricing: string }>;

  const results: unknown[] = [];
  const validationRows: string[] = [
    "competitor,plan,amount,rawText,exactText,evidence_ok,method",
  ];
  let llmUsed = false;
  let llmSkipped = !process.env.OPENAI_API_KEY;

  for (const c of competitors) {
    const html = readBestPricingHtml(runId, c.id);
    const blocked = isBlockedContent(html);
    const sourceUrl = registry[c.id]?.pricing ?? c.pricingUrl ?? c.homepageUrl;
    const snap = newSnapshotId(c.id, "pricing");
    const dom = extractPricingFromHtml(html, {
      competitorId: c.id,
      sourceUrl,
      snapshotId: snap,
    });
    const hybrid = await hybridExtractPricing(html, {
      competitorId: c.id,
      sourceUrl,
      snapshotId: snap,
      runId,
    });
    if (!hybrid.llmSkipped && hybrid.llm.length > 0) llmUsed = true;
    if (hybrid.llmSkipped) llmSkipped = true;

    const chosen = hybrid.hybrid.length ? hybrid.hybrid : dom;
    const { claims, failures } = extractNumericalClaimsFromPlans(chosen, html);
    for (const plan of chosen) {
      if (plan.price.kind !== "known") continue;
      const ok = !failures.some((f) => f.claimId.includes(plan.planName));
      validationRows.push(
        [
          c.id,
          plan.planName,
          plan.price.amount,
          `"${plan.price.rawText.replace(/"/g, "'")}"`,
          `"${plan.evidence.exactText.slice(0, 80).replace(/"/g, "'")}"`,
          ok ? "yes" : "no",
          plan.extractionMethod,
        ].join(","),
      );
    }

    results.push({
      competitorId: c.id,
      collectionBlocked: blocked,
      domCount: dom.length,
      llmCount: hybrid.llm.length,
      hybridCount: hybrid.hybrid.length,
      claims: claims.length,
      auditFailures: failures,
      homepage: extractHomepageFromHtml(readBestHomeHtml(runId, c.id), {
        competitorId: c.id,
        sourceUrl: registry[c.id]?.homepage ?? c.homepageUrl,
        snapshotId: newSnapshotId(c.id, "home"),
      }),
    });
  }

  ensureDir(PATHS.results);
  writeFileSync(join(PATHS.results, "experiment-c-validation.csv"), validationRows.join("\n"));
  const hasFailures = validationRows.some((r) => r.endsWith(",no"));
  const hasNumbers = validationRows.length > 1;
  const blockedCount = results.filter((r) => (r as { collectionBlocked?: boolean }).collectionBlocked).length;
  const status = !hasNumbers
    ? blockedCount >= 2
      ? "FAIL"
      : "PARTIAL"
    : hasFailures
      ? "PARTIAL"
      : "PASS";

  return {
    experiment: "C",
    runId,
    startedAt: isoNow(),
    llmUsed,
    llmSkipped,
    results,
    validationCsv: join(PATHS.results, "experiment-c-validation.csv"),
    status,
  };
}