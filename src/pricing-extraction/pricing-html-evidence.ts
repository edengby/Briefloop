import * as cheerio from "cheerio";
import type { Element } from "domhandler";

export type RichEvidenceBlock = {
  id: string;
  plainText: string;
  priceAnnotations: string;
  htmlSnippet: string;
};

function tagName(el: Element): string {
  return (el.tagName ?? "").toLowerCase();
}

export function elementHasStrikeThrough($: cheerio.CheerioAPI, el: Element): boolean {
  if (tagName(el) === "s" || tagName(el) === "del") return true;
  const style = ($(el).attr("style") ?? "").toLowerCase();
  const cls = ($(el).attr("class") ?? "").toLowerCase();
  if (/line-through|strike|strikethrough/.test(`${style} ${cls}`)) return true;
  const parent = $(el).parent()[0];
  if (parent && parent !== el) return elementHasStrikeThrough($, parent);
  return false;
}

/** Annotate $ amounts with strike/compare-at hints from DOM structure (not competitor-specific). */
export function describePricesInElement($: cheerio.CheerioAPI, el: Element): string {
  const parts: string[] = [];
  $(el)
    .find("*")
    .addBack()
    .each((_, node) => {
      if (node.type !== "tag") return;
      const text = $(node).clone().children().remove().end().text().replace(/\s+/g, " ").trim();
      const priceRe = /(?:US\$|\$|€|£)\s*(\d[\d,]*(?:\.\d+)?)/g;
      let m: RegExpExecArray | null;
      while ((m = priceRe.exec(text)) !== null) {
        const struck = elementHasStrikeThrough($, node as Element);
        parts.push(struck ? `compare-at:${m[0].replace(/\s+/g, "")}` : `current:${m[0].replace(/\s+/g, "")}`);
      }
    });
  return [...new Set(parts)].join("; ");
}

export function buildRichEvidenceBlocks(html: string, maxBlocks = 40): RichEvidenceBlock[] {
  const $ = cheerio.load(html);
  $("script, style, noscript").remove();
  const blocks: RichEvidenceBlock[] = [];
  let blockId = 0;

  const selectors = 'section, article, [class*="plan" i], [class*="pricing" i], [class*="tier" i], main > div';
  $(selectors).each((_, el) => {
    if (blocks.length >= maxBlocks) return false;
    const text = $(el).text().replace(/\s+/g, " ").trim();
    if (text.length < 20 || !/(\$|€|£|\d)/.test(text)) return;
    if (!/plan|pricing|tier|seat|month|annual|free|pro|business|core/i.test(text)) return;
    blockId += 1;
    const id = `evidence-block-${blockId}`;
    const priceAnnotations = describePricesInElement($, el);
    const htmlSnippet = $(el)
      .html()
      ?.replace(/\s+/g, " ")
      .replace(/></g, "> <")
      .slice(0, 2_000);
    $(el).attr("data-briefloop-evidence-id", id);
    blocks.push({
      id,
      plainText: text.slice(0, 2_400),
      priceAnnotations,
      htmlSnippet: htmlSnippet ?? "",
    });
  });

  return blocks;
}

export function formatRichBlocksForModel(blocks: RichEvidenceBlock[]): string {
  return blocks
    .map(
      (b) => `<!-- ${b.id} -->
PLAIN_TEXT: ${b.plainText}
PRICE_MARKERS: ${b.priceAnnotations || "none"}
HTML_SNIPPET: ${b.htmlSnippet}`.trim(),
    )
    .join("\n\n");
}