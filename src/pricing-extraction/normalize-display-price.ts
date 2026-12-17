/** Clean model output when plain text merged struck + current prices. */
export function normalizeDisplayedAmountText(
  displayedPriceText: string | null | undefined,
  price: number,
): string {
  const raw = (displayedPriceText ?? "").replace(/\s+/g, " ").trim();
  if (!raw) return `$${price}`;

  const dual = raw.match(
    /^(.*?)(?:US\$|\$)\s*(\d[\d,]*(?:\.\d+)?)\s+(?:US\$|\$)\s*(\d[\d,]*(?:\.\d+)?)(.*)$/i,
  );
  if (dual) {
    const pHigh = Number(dual[2]!.replace(/,/g, ""));
    const pLow = Number(dual[3]!.replace(/,/g, ""));
    const suffix = dual[4] ?? "";
    const current = pLow === price ? pLow : pHigh === price ? pHigh : price;
    const prefix = dual[1]?.trim();
    const head = prefix ? `${prefix} ` : "";
    return `${head}$${current}${suffix}`.replace(/\s+/g, " ").trim();
  }

  return raw;
}