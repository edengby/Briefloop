export type CollectionProvider = "firecrawl" | "playwright";
export type PricingExtractionProvider = "openai" | "dom";

export function collectionProvider(): CollectionProvider {
  const v = (process.env.BRIEFLOOP_COLLECTION_PROVIDER ?? "firecrawl").toLowerCase();
  return v === "playwright" ? "playwright" : "firecrawl";
}

export function pricingExtractionProvider(): PricingExtractionProvider {
  const v = (process.env.PRICING_EXTRACTION_PROVIDER ?? "openai").toLowerCase();
  return v === "dom" ? "dom" : "openai";
}

export function firecrawlApiUrl(): string {
  return process.env.FIRECRAWL_API_URL ?? "http://firecrawl:3002";
}

export function openAiModel(): string {
  return process.env.OPENAI_MODEL ?? "gpt-6-luna";
}

export function openAiTimeoutMs(): number {
  return Number(process.env.OPENAI_TIMEOUT_MS ?? 90_000);
}

export function openAiMaxOutputTokens(): number {
  return Number(process.env.OPENAI_MAX_OUTPUT_TOKENS ?? 4096);
}

export function firecrawlScrapeTimeoutMs(): number {
  return Number(process.env.FIRECRAWL_SCRAPE_TIMEOUT_MS ?? 90_000);
}

/** Bearer token for Firecrawl Local when not bound to loopback (Docker internal network). */
export function briefloopRunTimeoutMs(): number {
  return Number(process.env.BRIEFLOOP_RUN_TIMEOUT_MS ?? 1_200_000);
}

export function briefloopCollectPageTimeoutMs(): number {
  return Number(process.env.BRIEFLOOP_COLLECT_PAGE_TIMEOUT_MS ?? 120_000);
}

/** Pause after navigation so SPAs paint (loop2 uses ~5s). */
export function briefloopPlaywrightSettleMs(): number {
  return Number(process.env.BRIEFLOOP_PLAYWRIGHT_SETTLE_MS ?? 5_000);
}

/** When true, pricing deck image is viewport at plan grid; full page kept as evidence. */
export function pricingDisplayUsesViewport(): boolean {
  const v = (process.env.BRIEFLOOP_PRICING_DISPLAY_VIEWPORT ?? "1").trim().toLowerCase();
  return v !== "0" && v !== "false" && v !== "no";
}

/** Use OpenAI vision on full-page PNG to locate pricing-card band (requires OPENAI_API_KEY). */
export function pricingRegionVisionEnabled(): boolean {
  const v = (process.env.BRIEFLOOP_PRICING_REGION_VISION ?? "1").trim().toLowerCase();
  if (v === "0" || v === "false" || v === "no") return false;
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export function pricingRegionVisionModel(): string {
  return (
    process.env.OPENAI_VISION_MODEL?.trim() ||
    process.env.OPENAI_MODEL?.trim() ||
    openAiModel()
  );
}

export function firecrawlApiToken(): string | undefined {
  const t = process.env.FIRECRAWL_LOCAL_TOKEN ?? process.env.FIRECRAWL_API_TOKEN;
  return t?.trim() || undefined;
}