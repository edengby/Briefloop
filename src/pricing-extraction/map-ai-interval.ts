/** Map structured model interval strings to comparison intervals (no page scraping). */
export function mapAiInterval(
  value: string | null | undefined,
): "monthly" | "annual" | "unknown" {
  if (!value?.trim()) return "unknown";
  const t = value.trim().toLowerCase();
  if (t === "month" || t === "monthly" || t === "mo" || t === "/mo") return "monthly";
  if (t === "year" || t === "annual" || t === "yearly" || t === "yr" || t === "/yr") {
    return "annual";
  }
  return "unknown";
}