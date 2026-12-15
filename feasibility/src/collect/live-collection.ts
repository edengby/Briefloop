import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import {
  getCompetitorById,
  getPrimaryCompetitors,
  type CompetitorConfig,
} from "../../competitors.config.js";
import { extractHomepageFromHtml, extractPricingFromHtml } from "../extract/dom-pricing.js";
import { hybridExtractPricing } from "../extract/llm-pricing.js";
import { PATHS, ensureArtifactDirs } from "../paths.js";
import {
  hashBody,
  loadRecordedHttp,
  recordHttpResponse,
  saveHttpBody,
  writeRunManifest,
} from "../replay/recorder.js";
import { saveSnapshot, type SnapshotBundle } from "../snapshots/store.js";
import { isoNow, newRunId, newSnapshotId } from "../util/ids.js";
import { collectWithPlaywright, closeBrowser } from "./browser.js";

function loadRegistry(): Record<string, { homepage: string; pricing: string }> {
  try {
    const raw = readFileSync(join(PATHS.normalized, "url-registry.json"), "utf-8");
    return JSON.parse(raw).registry;
  } catch {
    return Object.fromEntries(
      getPrimaryCompetitors().map((c) => [
        c.id,
        { homepage: c.homepageUrl, pricing: c.pricingUrl ?? c.homepageUrl },
      ]),
    );
  }
}

function bodyFileName(key: string): string {
  return createHash("md5").update(key).digest("hex");
}

export interface LiveCollectionResult {
  runId: string;
  snapshots: SnapshotBundle[];
  replayable: boolean;
}

export async function runLiveCollection(competitorIds?: string[]): Promise<LiveCollectionResult> {
  ensureArtifactDirs();
  const runId = newRunId();
  const registry = loadRegistry();
  const competitors = (competitorIds ?? getPrimaryCompetitors().map((c) => c.id))
    .map((id) => getCompetitorById(id))
    .filter((c): c is CompetitorConfig => !!c);

  const snapshots: SnapshotBundle[] = [];

  for (const c of competitors) {
    const homepageUrl = registry[c.id]?.homepage ?? c.homepageUrl;
    const pricingUrl = registry[c.id]?.pricing ?? c.pricingUrl ?? c.homepageUrl;
    const collectedAt = isoNow();

    const home = await collectWithPlaywright(homepageUrl, c.screenshot?.cookieAcceptSelectors ?? []);
    const price = await collectWithPlaywright(pricingUrl, c.screenshot?.cookieAcceptSelectors ?? []);

    const homeKey = `${c.id}-homepage`;
    const priceKey = `${c.id}-pricing`;
    const homeBodyPath = saveHttpBody(runId, homeKey, home.html);
    const priceBodyPath = saveHttpBody(runId, priceKey, price.html);
    recordHttpResponse(runId, homeKey, {
      url: homeKey,
      finalUrl: home.finalUrl,
      status: 200,
      bodyPath: homeBodyPath,
      bodyHash: hashBody(home.html),
      recordedAt: isoNow(),
    });
    recordHttpResponse(runId, priceKey, {
      url: priceKey,
      finalUrl: price.finalUrl,
      status: 200,
      bodyPath: priceBodyPath,
      bodyHash: hashBody(price.html),
      recordedAt: isoNow(),
    });

    const homeSnap = newSnapshotId(c.id, "homepage");
    const priceSnap = newSnapshotId(c.id, "pricing");

    const homepage = extractHomepageFromHtml(home.html, {
      competitorId: c.id,
      sourceUrl: home.finalUrl,
      snapshotId: homeSnap,
      collectedAt,
    });

    const hybrid = await hybridExtractPricing(price.html, {
      competitorId: c.id,
      sourceUrl: price.finalUrl,
      snapshotId: priceSnap,
      collectedAt,
      runId,
    });

    const pricing =
      hybrid.hybrid.length > 0
        ? hybrid.hybrid
        : extractPricingFromHtml(price.html, {
            competitorId: c.id,
            sourceUrl: price.finalUrl,
            snapshotId: priceSnap,
            collectedAt,
          });

    const bundle: SnapshotBundle = {
      runId,
      competitorId: c.id,
      collectedAt,
      pricingUrl: price.finalUrl,
      homepageUrl: home.finalUrl,
      pricing,
      homepage,
      pricingHtmlPath: priceBodyPath,
      homepageHtmlPath: homeBodyPath,
    };
    saveSnapshot(bundle);
    snapshots.push(bundle);
  }

  await closeBrowser();

  writeRunManifest({
    runId,
    recordedAt: isoNow(),
    mode: "live",
    competitors: competitors.map((c) => c.id),
    llmCostUsd: null,
  });

  return { runId, snapshots, replayable: true };
}

export async function runReplayCollection(
  runId: string,
  competitorIds?: string[],
): Promise<LiveCollectionResult> {
  const registry = loadRegistry();
  const ids = competitorIds ?? getPrimaryCompetitors().map((c) => c.id);
  const snapshots: SnapshotBundle[] = [];

  for (const id of ids) {
    const c = getCompetitorById(id);
    if (!c) continue;
    const homeRec = loadRecordedHttp(runId, `${id}-homepage`);
    const priceRec = loadRecordedHttp(runId, `${id}-pricing`);
    if (!homeRec || !priceRec) {
      throw new Error(`Replay cache miss for competitor ${id} in run ${runId}`);
    }
    const homeBody = readFileSync(homeRec.bodyPath, "utf-8");
    const priceBody = readFileSync(priceRec.bodyPath, "utf-8");
    const collectedAt = isoNow();
    const homeSnap = newSnapshotId(id, "homepage-replay");
    const priceSnap = newSnapshotId(id, "pricing-replay");

    const bundle: SnapshotBundle = {
      runId: `replay-${runId}`,
      competitorId: id,
      collectedAt,
      pricingUrl: priceRec.finalUrl,
      homepageUrl: homeRec.finalUrl,
      pricing: extractPricingFromHtml(priceBody, {
        competitorId: id,
        sourceUrl: priceRec.finalUrl,
        snapshotId: priceSnap,
        collectedAt,
      }),
      homepage: extractHomepageFromHtml(homeBody, {
        competitorId: id,
        sourceUrl: homeRec.finalUrl,
        snapshotId: homeSnap,
        collectedAt,
      }),
    };
    snapshots.push(bundle);
  }

  return { runId: `replay-${runId}`, snapshots, replayable: true };
}