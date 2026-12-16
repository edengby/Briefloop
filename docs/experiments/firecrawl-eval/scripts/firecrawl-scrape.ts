export type FirecrawlScrapeFormats = (
  | "markdown"
  | "html"
  | "rawHtml"
  | "links"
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
    links?: string[];
    screenshot?: string;
    metadata?: {
      sourceURL?: string;
      url?: string;
      statusCode?: number;
      title?: string;
      [key: string]: unknown;
    };
    [key: string]: unknown;
  };
  raw?: unknown;
};

export async function scrapeViaFirecrawlApi(
  baseUrl: string,
  targetUrl: string,
  formats: FirecrawlScrapeFormats,
  timeoutMs = 90_000,
): Promise<FirecrawlScrapeResult> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs + 5_000);
  try {
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/v2/scrape`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: targetUrl,
        formats,
        timeout: timeoutMs,
      }),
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
    const body = parsed as {
      success?: boolean;
      error?: string;
      data?: FirecrawlScrapeResult["data"];
    };
    const cloudSourced =
      JSON.stringify(parsed).includes("firecrawl-cloud") ||
      JSON.stringify(parsed).includes('"source":"firecrawl-cloud"');
    if (cloudSourced) {
      return {
        success: false,
        error: "response indicates Firecrawl Cloud fallback (disallowed)",
        elapsedMs: Date.now() - started,
        data: body.data,
        raw: parsed,
      };
    }
    if (!res.ok || body.success === false) {
      return {
        success: false,
        error: body.error ?? `HTTP ${res.status}`,
        elapsedMs: Date.now() - started,
        data: body.data,
        raw: parsed,
      };
    }
    return {
      success: true,
      elapsedMs: Date.now() - started,
      data: body.data,
      raw: parsed,
    };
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

export async function waitForFirecrawlHealth(
  baseUrl: string,
  maxWaitMs = 120_000,
): Promise<boolean> {
  const deadline = Date.now() + maxWaitMs;
  const paths = ["/health/readiness", "/health"];
  while (Date.now() < deadline) {
    for (const p of paths) {
      try {
        const res = await fetch(`${baseUrl.replace(/\/$/, "")}${p}`, {
          signal: AbortSignal.timeout(4_000),
        });
        if (res.ok) {
          const t = await res.text();
          if (t.includes("ok") || res.status === 200) return true;
        }
      } catch {
        /* retry */
      }
    }
    await new Promise((r) => setTimeout(r, 2_000));
  }
  return false;
}

/** Briefloop pricing parser expects rendered innerText in an HTML comment. */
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
  return `<!-- briefloop-rendered-text\n${rendered}\n-->\n<!-- firecrawl-final-url ${finalUrl} -->\n${dom}`;
}