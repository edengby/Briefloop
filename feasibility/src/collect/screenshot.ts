import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { getPrimaryCompetitors, type CompetitorConfig, type PageKind } from "../../competitors.config.js";
import { PATHS, ensureArtifactDirs, ensureDir } from "../paths.js";
import { isoNow, newRunId } from "../util/ids.js";
import { readFileSync } from "node:fs";
import { closeBrowser, dismissCookieBanner, newPage } from "./browser.js";

export interface ScreenshotArtifact {
  competitorId: string;
  pageKind: PageKind;
  url: string;
  mode: "fullpage" | "viewport" | "element";
  path: string;
  leadershipReady: "yes" | "partial" | "no";
  notes: string[];
}

export interface ExperimentBResult {
  experiment: "B";
  runId: string;
  startedAt: string;
  artifacts: ScreenshotArtifact[];
  genericOps: string[];
  perCompetitorConfig: string[];
  status: "PASS" | "PARTIAL" | "FAIL";
}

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

export async function runExperimentB(): Promise<ExperimentBResult> {
  ensureArtifactDirs();
  const runId = newRunId();
  const startedAt = isoNow();
  const registry = loadRegistry();
  const competitors = getPrimaryCompetitors();
  const artifacts: ScreenshotArtifact[] = [];
  const genericOps = [
    "viewport 1440x900",
    "fullPage screenshot",
    "viewport screenshot",
    "cookie dismiss helper",
    "pricing section locator heuristics",
  ];
  const perCompetitorConfig: string[] = [];

  for (const c of competitors) {
    const urls: { kind: PageKind; url: string }[] = [
      { kind: "homepage", url: registry[c.id]?.homepage ?? c.homepageUrl },
      { kind: "pricing", url: registry[c.id]?.pricing ?? c.pricingUrl ?? c.homepageUrl },
    ];
    if (c.screenshot?.cookieAcceptSelectors?.length) {
      perCompetitorConfig.push(`${c.id}: cookie selectors`);
    }
    if (c.screenshot?.pricingSectionSelectors?.length) {
      perCompetitorConfig.push(`${c.id}: pricing section selectors`);
    }

    const page = await newPage();
    try {
      for (const { kind, url } of urls) {
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
        try {
          await page.waitForLoadState("networkidle", { timeout: 12_000 });
        } catch {
          await page.waitForTimeout(2500);
        }
        await dismissCookieBanner(page, c.screenshot?.cookieAcceptSelectors ?? []);

        const dir = join(PATHS.screenshots, c.id);
        ensureDir(dir);
        const base = `${kind}-${runId}`;

        const fullPath = join(dir, `${base}-fullpage.png`);
        await page.screenshot({ path: fullPath, fullPage: true });
        artifacts.push({
          competitorId: c.id,
          pageKind: kind,
          url,
          mode: "fullpage",
          path: fullPath,
          leadershipReady: kind === "pricing" ? "partial" : "yes",
          notes: kind === "pricing" ? ["May need crop for deck density"] : [],
        });

        const vpPath = join(dir, `${base}-viewport.png`);
        await page.screenshot({ path: vpPath, fullPage: false });
        artifacts.push({
          competitorId: c.id,
          pageKind: kind,
          url,
          mode: "viewport",
          path: vpPath,
          leadershipReady: "yes",
          notes: [],
        });

        const selectors = c.screenshot?.pricingSectionSelectors ?? [
          '[class*="pricing"]',
          '[id*="pricing"]',
          "main",
          "table",
        ];
        if (kind === "pricing") {
          let elementCaptured = false;
          for (const sel of selectors) {
            try {
              const loc = page.locator(sel).first();
              if (await loc.isVisible({ timeout: 2000 })) {
                const elPath = join(dir, `${base}-element.png`);
                await loc.screenshot({ path: elPath });
                artifacts.push({
                  competitorId: c.id,
                  pageKind: kind,
                  url,
                  mode: "element",
                  path: elPath,
                  leadershipReady: "yes",
                  notes: [`selector: ${sel}`],
                });
                elementCaptured = true;
                break;
              }
            } catch {
              /* next */
            }
          }
          if (!elementCaptured) {
            artifacts.push({
              competitorId: c.id,
              pageKind: kind,
              url,
              mode: "element",
              path: vpPath,
              leadershipReady: "partial",
              notes: ["No pricing container matched; viewport used"],
            });
          }
        }
      }
    } finally {
      await page.close();
    }
  }

  await closeBrowser();

  const pricingElements = artifacts.filter((a) => a.mode === "element" && a.pageKind === "pricing");
  const status =
    pricingElements.length >= competitors.length ? "PASS" : pricingElements.length > 0 ? "PARTIAL" : "FAIL";

  return {
    experiment: "B",
    runId,
    startedAt,
    artifacts,
    genericOps,
    perCompetitorConfig,
    status,
  };
}

export function writeExperimentBResult(result: ExperimentBResult): void {
  ensureDir(PATHS.results);
  writeFileSync(join(PATHS.results, "experiment-b.json"), JSON.stringify(result, null, 2));
}