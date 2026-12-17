import { describe, expect, it } from "vitest";
import type { PricingPlanRow } from "@/src/core/pricing";
import {
  formatPlanPriceDisplay,
  formatPriceCell,
  normalizePriceDisplayString,
  priceTextHasDuplicateUnits,
} from "@/src/core/format-display-price";
import { computeChangeLabel } from "@/src/core/pricing-comparison";

function plan(partial: Partial<PricingPlanRow> & Pick<PricingPlanRow, "planKey" | "planName">): PricingPlanRow {
  return {
    amountText: "$25",
    currency: "USD",
    interval: "monthly",
    evidenceSnippet: `${partial.planName} plan $25/month on official pricing page`,
    ...partial,
  };
}

describe("formatPriceCell / formatPlanPriceDisplay", () => {
  it("formats canonical examples without duplicate units", () => {
    expect(
      formatPriceCell(
        plan({ planKey: "free", planName: "Free", amountText: "$0", interval: "monthly" }),
      ),
    ).toBe("$0/mo");
    expect(
      formatPriceCell(
        plan({
          planKey: "plus",
          planName: "Plus",
          amountText: "$30",
          billingBasis: "per_seat",
          interval: "monthly",
        }),
      ),
    ).toBe("$30/user/mo");
    expect(
      formatPriceCell(
        plan({
          planKey: "biz",
          planName: "Business",
          amountText: "$100",
          billingBasis: "per_seat",
          interval: "monthly",
        }),
      ),
    ).toBe("$100/user/mo");
    expect(formatPriceCell(plan({ planKey: "pro", planName: "Pro", amountText: "$25" }))).toBe("$25/mo");
    expect(
      formatPriceCell(plan({ planKey: "core", planName: "Core", amountText: "$180", interval: "annual" })),
    ).toBe("$180/yr");
    expect(
      formatPriceCell(
        plan({ planKey: "ent", planName: "Enterprise", amountText: "Custom", interval: "unknown" }),
      ),
    ).toBe("Custom");
  });

  it("shows billed annually subline for monthly display under annual commitment", () => {
    const fmt = formatPlanPriceDisplay(
      plan({
        planKey: "pro",
        planName: "Pro",
        amountText: "$20",
        interval: "monthly",
        billingCommitment: "annual",
        evidenceSnippet: "Pro plan $20/month billed annually on pricing page",
      }),
    );
    expect(fmt.headline).toBe("$20/mo");
    expect(fmt.sublines).toContain("Billed annually");
  });

  it("does not append /mo when amountText already contains interval tokens", () => {
    const cell = formatPriceCell(
      plan({
        planKey: "plus",
        planName: "Plus",
        amountText: "$30/user/month",
        billingBasis: "per_seat",
        interval: "monthly",
        evidenceSnippet: "Plus plan $30/user/month on pricing page",
      }),
    );
    expect(priceTextHasDuplicateUnits(cell)).toBe(false);
    expect(cell).toBe("$30/user/mo");
  });

  it("repairs legacy duplicate-unit persisted strings", () => {
    expect(normalizePriceDisplayString("$0/month/mo")).toBe("$0/mo");
    expect(normalizePriceDisplayString("$30/user/month/seat/mo")).toBe("$30/user/mo");
    expect(normalizePriceDisplayString("$100/user/month/seat/mo")).toBe("$100/user/mo");
  });
});

describe("computeChangeLabel billing safety", () => {
  it("never uses percentage on zero baseline", () => {
    expect(computeChangeLabel(0, 9, false)).toMatchObject({
      label: "First observation",
      direction: "missing_previous",
    });
  });
});