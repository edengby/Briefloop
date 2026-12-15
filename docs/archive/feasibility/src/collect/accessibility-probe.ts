import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  COMPETITORS,
  type CompetitorConfig,
  type PageKind,
  getPrimaryCompetitors,
} from "../../competitors.config.js";
import { PATHS, ensureArtifactDirs, ensureDir } from "../paths.js";
import type { CompetitorPageObservation } from "../schemas/observation.js";
import { isoNow, newRunId, newSnapshotId } from "../util/ids.js";
import {
  analyzeHtml,
  discoverPricingUrl,
  fetchPage,
  saveRawHtml,
} from "../util/http.js";
import { closeBrowser, collectWithPlaywright } from "./browser.js";

export interface ExperimentAResult {
  experiment: "A";
  runId: string;
  startedAt: string;
  observations: CompetitorPageObservation[];
  urlRegistry: Record<string, { homepage: string; pricing: string }>;
  status: "PASS" | "PARTIAL" | "FAIL";
}

function pageUrl(c: CompetitorConfig, kind: PageKind, registry: Record<string, { homepage: string; pricing: string }>): string {
  if (kind === "homepage") return registry[c.id]?.homepage ?? c.homepageUrl;
  return registry[c.id]?.pricing ?? c.pricingUrl ?? c.homepageUrl;
}

export async function runExperimentA(options?: {
  competitors?: CompetitorConfig[];
}): Promise<ExperimentAResult> {
  ensureArtifactDirs();
  const runId = newRunId();
  const startedAt = isoNow();
  const competitors = options?.competitors ?? COMPETITORS;
  const registry: Record<string, { homepage: string; pricing: string }> = {};
  const observations: CompetitorPageObservation[] = [];

  for (const c of competitors) {
    registry[c.id] = {
      homepage: c.homepageUrl,
      pricing: c.pricingUrl ?? c.homepageUrl,
    };
  }

  for (const c of competitors) {
    if (!c.pricingUrl) {
      try {
        const home = await fetchPage(c.homepageUrl);
        const discovered = discoverPricingUrl(home.html, home.finalUrl);
        if (discovered) registry[c.id].pricing = discovered;
      } catch (e) {
        observations.push(failedObs(c, "homepage", c.homepageUrl, runId, String(e)));
      }
    }
  }

  for (const c of competitors) {
    for (const kind of ["homepage", "pricing"] as PageKind[]) {
      const url = pageUrl(c, kind, registry);
      const collectedAt = isoNow();
      const snapshotId = newSnapshotId(c.id, kind);

      try {
        const http = await fetchPage(url);
        const httpAnalysis = analyzeHtml(http.html);
        const httpPath = saveRawHtml(runId, c.id, kind, "http", http.html);

        let pwHtml = "";
        let pwMeta = {
          finalUrl: http.finalUrl,
          title: httpAnalysis.title,
          visibleTextLength: httpAnalysis.visibleTextLength,
          cookieBanner: false,
          authRequired: false,
          antiBotSignals: [] as string[],
          durationMs: 0,
        };

        try {
          const pw = await collectWithPlaywright(
            url,
            c.screenshot?.cookieAcceptSelectors ?? [],
          );
          pwHtml = pw.html;
          pwMeta = {
            finalUrl: pw.finalUrl,
            title: pw.title,
            visibleTextLength: pw.visibleTextLength,
            cookieBanner: pw.cookieBanner,
            authRequired: pw.authRequired,
            antiBotSignals: pw.antiBotSignals,
            durationMs: pw.durationMs,
          };
          saveRawHtml(runId, c.id, kind, "playwright", pw.html);
        } catch (e) {
          pwMeta.antiBotSignals.push(`playwright_error:${String(e)}`);
        }

        const pwAnalysis = pwHtml ? analyzeHtml(pwHtml) : null;
        const jsRequired =
          (httpAnalysis.jsRequired && !httpAnalysis.meaningfulContent) ||
          (pwAnalysis?.visibleTextLength ?? 0) > httpAnalysis.visibleTextLength + 100;
        const meaningful =
          (pwAnalysis?.visibleTextLength ?? httpAnalysis.visibleTextLength) >= 200;
        const recommendedMethod =
          jsRequired || !httpAnalysis.meaningfulContent ? "playwright" : "http";

        const geoNotes: string[] = [];
        if (/€|EUR/.test(pwHtml || http.html)) geoNotes.push("EUR symbols present");
        if (/\$|USD/.test(pwHtml || http.html)) geoNotes.push("USD symbols present");

        observations.push({
          competitorId: c.id,
          pageKind: kind,
          requestedUrl: url,
          finalUrl: pwMeta.finalUrl || http.finalUrl,
          httpStatus: http.status,
          durationMs: http.durationMs + pwMeta.durationMs,
          renderMode: recommendedMethod,
          jsRequired,
          meaningfulContent: meaningful,
          authRequired: pwMeta.authRequired,
          cookieBanner: pwMeta.cookieBanner,
          antiBotSignals: [...new Set([...http.antiBotSignals, ...pwMeta.antiBotSignals])],
          geoCurrencyNotes: geoNotes,
          collectionRestrictions: [],
          recommendedMethod,
          rawHtmlPath: httpPath,
          visibleTextLength: pwAnalysis?.visibleTextLength ?? httpAnalysis.visibleTextLength,
          title: pwMeta.title || httpAnalysis.title,
          runId,
          snapshotId,
          collectedAt,
        });
      } catch (e) {
        observations.push(failedObs(c, kind, url, runId, String(e)));
      }
    }
  }

  await closeBrowser();

  const primary = getPrimaryCompetitors();
  const primaryPages = observations.filter((o) =>
    primary.some((p) => p.id === o.competitorId),
  );
  const ok = primaryPages.filter((o) => o.meaningfulContent && !o.error).length;
  const status =
    ok === primaryPages.length ? "PASS" : ok >= primaryPages.length - 1 ? "PARTIAL" : "FAIL";

  const registryPath = join(PATHS.normalized, "url-registry.json");
  ensureDir(PATHS.normalized);
  writeFileSync(registryPath, JSON.stringify({ runId, registry }, null, 2));

  return { experiment: "A", runId, startedAt, observations, urlRegistry: registry, status };
}

function failedObs(
  c: CompetitorConfig,
  kind: PageKind,
  url: string,
  runId: string,
  error: string,
): CompetitorPageObservation {
  return {
    competitorId: c.id,
    pageKind: kind,
    requestedUrl: url,
    finalUrl: url,
    httpStatus: 0,
    durationMs: 0,
    renderMode: "playwright",
    jsRequired: true,
    meaningfulContent: false,
    authRequired: false,
    cookieBanner: false,
    antiBotSignals: [],
    geoCurrencyNotes: [],
    collectionRestrictions: [],
    recommendedMethod: "playwright",
    runId,
    snapshotId: newSnapshotId(c.id, kind),
    collectedAt: isoNow(),
    error,
  };
}

export function writeExperimentAResult(result: ExperimentAResult): void {
  ensureDir(PATHS.results);
  writeFileSync(join(PATHS.results, "experiment-a.json"), JSON.stringify(result, null, 2));
}