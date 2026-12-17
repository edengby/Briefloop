import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  classifyCapturedPageContent,
  hasMeaningfulCompetitorPricingOrMarketing,
  visibleTextFromCapturedHtml,
} from "@/src/core/capture-content";

describe("capture content classification regressions", () => {
  it("accepts genuine Bolt pricing HTML despite Cloudflare mention in script comments", () => {
    const html = fs.readFileSync(
      path.join(process.cwd(), "fixtures/regression/bolt-pricing-genuine.html"),
      "utf8",
    );
    const visible = visibleTextFromCapturedHtml(html);
    expect(hasMeaningfulCompetitorPricingOrMarketing(visible)).toBe(true);
    const cls = classifyCapturedPageContent(visible, html, "https://bolt.new/pricing");
    expect(cls).toBe("competitor_content");
  });

  it("rejects genuine Cloudflare challenge page", () => {
    const html = fs.readFileSync(
      path.join(process.cwd(), "fixtures/regression/cloudflare-home-challenge.html"),
      "utf8",
    );
    const rendered = "Just a moment... Performing security verification.";
    expect(classifyCapturedPageContent(rendered, html, "https://example.com/")).toBe(
      "security_challenge",
    );
  });
});