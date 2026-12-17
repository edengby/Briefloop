/** Firecrawl / capture bundle metadata embedded in stored HTML artifacts. */
export type CaptureCitationSource = {
  collectionEngine: "firecrawl" | "playwright" | "unknown";
  firecrawlFinalUrl: string | null;
  renderedText: string;
};

const RENDERED_RE = /<!-- briefloop-rendered-text\r?\n([\s\S]*?)\r?\n-->/;
const FINAL_URL_RE = /<!-- firecrawl-final-url\s+([^\s]+)\s*-->/;
const ENGINE_RE = /<!-- briefloop-collection-engine\s+(firecrawl|playwright)\s*-->/;

export function parseCaptureCitationSource(html: string): CaptureCitationSource {
  const renderedMatch = html.match(RENDERED_RE);
  const renderedText = renderedMatch?.[1]?.trim() ?? "";
  const finalUrl = html.match(FINAL_URL_RE)?.[1]?.trim() ?? null;
  const engineRaw = html.match(ENGINE_RE)?.[1];
  const collectionEngine =
    engineRaw === "firecrawl" || engineRaw === "playwright" ? engineRaw : "unknown";
  return {
    collectionEngine: collectionEngine === "unknown" && finalUrl ? "firecrawl" : collectionEngine,
    firecrawlFinalUrl: finalUrl,
    renderedText,
  };
}

function normalizeFind(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * Anchored excerpt from the capture text that cross-references (הצלבה) the model evidence quote.
 */
export function anchorCitationExcerpt(
  renderedText: string,
  opts: { evidenceSnippet?: string | null; planName?: string },
  context = 140,
): string | null {
  const flat = renderedText.replace(/\s+/g, " ").trim();
  if (!flat) return null;

  const needles = [opts.evidenceSnippet, opts.planName]
    .map((n) => n?.replace(/\s+/g, " ").trim())
    .filter((n): n is string => Boolean(n && n.length >= 2));

  for (const needle of needles) {
    const idx = normalizeFind(flat).indexOf(normalizeFind(needle));
    if (idx < 0) continue;
    const start = Math.max(0, idx - context);
    const end = Math.min(flat.length, idx + needle.length + context);
    const slice = flat.slice(start, end).trim();
    const prefix = start > 0 ? "…" : "";
    const suffix = end < flat.length ? "…" : "";
    return `${prefix}${slice}${suffix}`;
  }

  if (opts.planName) {
    const idx = normalizeFind(flat).indexOf(normalizeFind(opts.planName));
    if (idx >= 0) {
      const start = Math.max(0, idx - 40);
      const end = Math.min(flat.length, idx + 120);
      return `${start > 0 ? "…" : ""}${flat.slice(start, end).trim()}${end < flat.length ? "…" : ""}`;
    }
  }

  return null;
}

export function citationLabel(
  engine: CaptureCitationSource["collectionEngine"],
  observedAt: string,
): string {
  const when = observedAt.slice(0, 19).replace("T", " ");
  if (engine === "firecrawl") return `Firecrawl capture · ${when} UTC`;
  if (engine === "playwright") return `Browser capture · ${when} UTC`;
  return `Captured evidence · ${when} UTC`;
}