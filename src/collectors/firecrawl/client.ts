/** Firecrawl Local v2 scrape client (internal network only; FIRECRAWL_CLOUD=off on server). */

export type FirecrawlScrapeFormats = (
  | "markdown"
  | "html"
  | "rawHtml"
  | { type: "screenshot"; fullPage?: boolean; viewport?: { width: number; height: number } }
)[];

export type FirecrawlScrapeResult = {
  success: boolean;
  error?: string;
  elapsedMs: number;
  data?: {
    markdown?: string;
    html?: string;
    rawHtml?: string;
    screenshot?: string;
    metadata?: { sourceURL?: string; url?: string; statusCode?: number; title?: string };
  };
};

export async function scrapeViaFirecrawlApi(
  baseUrl: string,
  targetUrl: string,
  formats: FirecrawlScrapeFormats,
  timeoutMs = 90_000,
  bearerToken?: string,
): Promise<FirecrawlScrapeResult> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs + 5_000);
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (bearerToken?.trim()) headers.Authorization = `Bearer ${bearerToken.trim()}`;
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/v2/scrape`, {
      method: "POST",
      headers,
      body: JSON.stringify({ url: targetUrl, formats, timeout: timeoutMs }),
      signal: controller.signal,
    });
    const text = await res.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return {
        success: false,
        error: `non-json response (${res.status}): ${text.slice(0, 400)}`,
        elapsedMs: Date.now() - started,
      };
    }
    const body = parsed as { success?: boolean; error?: string; data?: FirecrawlScrapeResult["data"] };
    const cloudSourced = JSON.stringify(parsed).includes("firecrawl-cloud");
    if (cloudSourced) {
      return {
        success: false,
        error: "Firecrawl Cloud response disallowed (set FIRECRAWL_CLOUD=off)",
        elapsedMs: Date.now() - started,
        data: body.data,
      };
    }
    if (!res.ok || body.success === false) {
      return {
        success: false,
        error: body.error ?? `HTTP ${res.status}`,
        elapsedMs: Date.now() - started,
        data: body.data,
      };
    }
    return { success: true, elapsedMs: Date.now() - started, data: body.data };
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "scrape_failed",
      elapsedMs: Date.now() - started,
    };
  } finally {
    clearTimeout(timer);
  }
}

export function briefloopHtmlFromFirecrawl(
  rawHtml: string | undefined,
  markdown: string | undefined,
  finalUrl: string,
): string {
  const rendered =
    markdown?.replace(/\s+/g, " ").trim().slice(0, 120_000) ??
    rawHtml
      ?.replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120_000) ??
    "";
  const dom = rawHtml ?? `<html><body><pre>${markdown ?? ""}</pre></body></html>`;
  return `<!-- briefloop-rendered-text\n${rendered}\n-->\n<!-- firecrawl-final-url ${finalUrl} -->\n<!-- briefloop-collection-engine firecrawl -->\n${dom}`;
}