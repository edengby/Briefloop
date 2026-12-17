import { collectionProvider } from "@/src/config/pipeline";
import type { CollectResult } from "@/src/collectors/live-collector";
import { collectPageViaPlaywright } from "@/src/collectors/live-collector";
import { collectPageViaFirecrawl } from "@/src/collectors/firecrawl-collector";

export type { CollectResult } from "@/src/collectors/live-collector";

export async function collectPage(
  runId: string,
  competitorId: string,
  kind: "home" | "pricing",
  url: string,
): Promise<CollectResult> {
  if (collectionProvider() === "playwright") {
    return collectPageViaPlaywright(runId, competitorId, kind, url);
  }
  /** Pricing pages often need live toggles/cookies; use Playwright for any competitor URL. */
  if (kind === "pricing") {
    return collectPageViaPlaywright(runId, competitorId, kind, url);
  }
  const fc = await collectPageViaFirecrawl(runId, competitorId, kind, url);
  if (fc.status === "ok") return fc;
  return collectPageViaPlaywright(runId, competitorId, kind, url);
}