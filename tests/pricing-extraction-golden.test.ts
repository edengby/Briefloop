import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { extractPricingFromDom } from "@/src/collectors/extract/dom-pricing";
import { validateExtractionCandidates } from "@/src/pricing-extraction/validate-candidates";
import type { PricingExtractionResponse } from "@/src/pricing-extraction/schema";
import { classifyCapturedPageContent } from "@/src/core/capture-content";

describe("golden pricing regression (captured evidence)", () => {
  it("lovable: no fictitious Teams plan", () => {
    const html = fs.readFileSync(
      path.join(process.cwd(), "fixtures/regression/lovable-pricing-live-review.html"),
      "utf8",
    );
    const rows = extractPricingFromDom(html, "lovable");
    expect(rows.some((r) => /^teams$/i.test(r.planName))).toBe(false);
  });

  it("replit: Free stays $0 not $20 bleed", () => {
    const html = fs.readFileSync(
      path.join(process.cwd(), "fixtures/regression/replit-free-vs-paid.html"),
      "utf8",
    );
    const rows = extractPricingFromDom(html, "replit");
    const free = rows.find((r) => r.planName.toLowerCase() === "free");
    const core = rows.find((r) => r.planName.toLowerCase() === "core");
    expect(free?.amountText).toMatch(/\$0/);
    expect(core?.amountText).toMatch(/\$20/);
    expect(free?.amountText).not.toBe(core?.amountText);
  });

  it("bolt: Teams per-seat basis preserved in DOM path", () => {
    const html = fs.readFileSync(
      path.join(process.cwd(), "fixtures/regression/bolt-teams-per-seat.html"),
      "utf8",
    );
    const teams = extractPricingFromDom(html, "bolt").find((r) =>
      r.planName.toLowerCase().includes("teams"),
    );
    expect(teams?.billingBasis).toBe("per_seat");
  });

  it("openai path: paraphrased quote verifies when cited block has plan and price", () => {
    const html = `<main>
      <section class="pricing-plan" data-briefloop-evidence-id="evidence-block-1">
        <h3>Pro</h3>
        <p>$25<span>/month</span></p>
        <p>Billed monthly</p>
      </section>
    </main>`;
    const rendered =
      "<!-- briefloop-rendered-text\nPro $25 per month billed monthly\n--><main>Pro $25 per month</main>";
    const fakeModel: PricingExtractionResponse = {
      extractionStatus: "ok",
      rows: [
        {
          planName: "Pro",
          price: 25,
          currency: "USD",
          displayedPriceText: "$25/mo",
          displayInterval: "monthly",
          billingInterval: "monthly",
          billingCommitment: "monthly",
          billingBasis: "flat",
          priceType: "regular",
          evidenceBlockId: "evidence-block-1",
          evidenceText: "The Pro tier is twenty-five dollars each month on the pricing card",
        },
      ],
    };
    const v = validateExtractionCandidates({ html, renderedText: rendered, response: fakeModel });
    expect(v.verifiedPlans).toHaveLength(1);
    expect(v.verifiedPlans[0]?.planName).toBe("Pro");
    expect(v.attestationMethods.evidence_block_plan_price).toBe(1);
  });

  it("challenge page rejects verified pricing via validator", () => {
    const html = fs.readFileSync(
      path.join(process.cwd(), "fixtures/regression/cloudflare-home-challenge.html"),
      "utf8",
    );
    const rendered = "Just a moment... Performing security verification.";
    const fakeModel: PricingExtractionResponse = {
      extractionStatus: "ok",
      rows: [
        {
          planName: "Pro",
          price: 25,
          currency: "USD",
          displayedPriceText: "$25",
          displayInterval: "monthly",
          billingInterval: "monthly",
          billingCommitment: null,
          billingBasis: "flat",
          priceType: "regular",
          evidenceBlockId: null,
          evidenceText: "Pro $25",
        },
      ],
    };
    const v = validateExtractionCandidates({ html, renderedText: rendered, response: fakeModel });
    expect(v.verifiedPlans).toHaveLength(0);
    expect(classifyCapturedPageContent(rendered, html, "")).toBe("security_challenge");
  });
});