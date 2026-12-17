import { describe, expect, it } from "vitest";
import {
  anchorCitationExcerpt,
  parseCaptureCitationSource,
} from "@/src/core/capture-citation";

describe("capture citation (Firecrawl anchor)", () => {
  const html = `<!-- briefloop-rendered-text
Pricing Pro $25/month Teams $30 per user
-->
<!-- firecrawl-final-url https://bolt.new/pricing -->
<!-- briefloop-collection-engine firecrawl -->
<html></html>`;

  it("parses Firecrawl bundle metadata", () => {
    const s = parseCaptureCitationSource(html);
    expect(s.collectionEngine).toBe("firecrawl");
    expect(s.firecrawlFinalUrl).toBe("https://bolt.new/pricing");
    expect(s.renderedText).toContain("Pro $25/month");
  });

  it("anchors excerpt around model evidence quote", () => {
    const s = parseCaptureCitationSource(html);
    const excerpt = anchorCitationExcerpt(s.renderedText, {
      evidenceSnippet: "Pro $25/month",
      planName: "Pro",
    });
    expect(excerpt).toContain("Pro $25/month");
  });
});