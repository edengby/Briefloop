export type BillingToggleState = "monthly" | "yearly" | "ambiguous" | "not_visible";

function htmlShowsActiveToggle(html: string, label: "monthly" | "yearly"): boolean {
  const re = new RegExp(
    `(?:aria-selected="true"|data-state="active"|aria-checked="true")[^>]{0,120}>\\s*${label}\\s*<|` +
      `>\\s*${label}\\s*</[^>]+>[^<]{0,80}(?:aria-selected="true"|data-state="active")`,
    "i",
  );
  return re.test(html);
}

/** Infer visible billing toggle from capture HTML + rendered text (not model commentary). */
export function detectBillingToggleState(renderedText: string, html: string): BillingToggleState {
  const monthlyActive = htmlShowsActiveToggle(html, "monthly");
  const yearlyActive = htmlShowsActiveToggle(html, "yearly");
  if (monthlyActive && !yearlyActive) return "monthly";
  if (yearlyActive && !monthlyActive) return "yearly";
  if (monthlyActive && yearlyActive) return "ambiguous";

  const blob = `${renderedText} ${html}`.replace(/\s+/g, " ").slice(0, 24_000);
  const hasToggleUi = /\bMonthly\b/i.test(blob) && /\bYearly\b/i.test(blob);
  if (!hasToggleUi) return "not_visible";

  const monthlyPrice = /\/\s*mo\b|\/month|per month/i.test(blob);
  const annualCopy = /billed annually|per year|\/\s*yr\b|annual billing/i.test(blob);
  if (monthlyPrice && !annualCopy) return "monthly";
  if (annualCopy && !monthlyPrice) return "yearly";
  return "ambiguous";
}

export function applyToggleToExtractionIntervals(
  toggle: BillingToggleState,
  displayInterval: string | null | undefined,
  billingInterval: string | null | undefined,
): { displayInterval: string; billingCommitment: string } {
  const display = (displayInterval ?? "unknown").toLowerCase();
  const billing = (billingInterval ?? display).toLowerCase();

  if (toggle === "monthly") {
    return {
      displayInterval: display === "unknown" ? "monthly" : display,
      billingCommitment: billing === "annual" ? "unknown" : billing,
    };
  }
  if (toggle === "yearly") {
    return {
      displayInterval: display === "unknown" ? "annual" : display,
      billingCommitment: billing === "unknown" ? "annual" : billing,
    };
  }
  return {
    displayInterval: display,
    billingCommitment: billing,
  };
}