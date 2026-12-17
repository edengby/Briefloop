import { describe, expect, it } from "vitest";
import {
  detectBillingToggleState,
  applyToggleToExtractionIntervals,
} from "@/src/pricing-extraction/billing-toggle-state";

describe("billing toggle state", () => {
  it("detects monthly when prices show /month", () => {
    const html = `<div><span data-state="active">Monthly</span><span>Yearly</span> Core $20/month</div>`;
    const rendered = "Plans Monthly Yearly Core $20/month Pro $100/month";
    expect(detectBillingToggleState(rendered, html)).toBe("monthly");
  });

  it("rejects inferring annual billing from toggle alone when capture shows monthly prices", () => {
    const out = applyToggleToExtractionIntervals("monthly", "monthly", "annual");
    expect(out.billingCommitment).toBe("unknown");
  });

  it("flags ambiguous when both toggles appear active in HTML", () => {
    const html = `<button aria-selected="true">Monthly</button><button aria-selected="true">Yearly</button>`;
    expect(detectBillingToggleState("Monthly Yearly", html)).toBe("ambiguous");
  });
});