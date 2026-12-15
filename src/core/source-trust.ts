/** Official pricing-page hosts for in-scope competitors (public HTTPS only). */
const OFFICIAL_PRICING_HOSTS: Record<string, string[]> = {
  lovable: ["lovable.dev"],
  bolt: ["bolt.new", "stackblitz.com"],
  replit: ["replit.com"],
};

export function competitorKey(name: string | undefined): string {
  return (name ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "").trim();
}

export function isOfficialPricingSource(
  competitor: string | undefined,
  source: string | undefined,
): boolean {
  if (!source) return false;
  const src = source.toLowerCase();
  if (/sponsored|ads\.|reddit\.com|x\.com|twitter|launchpad|guest post|techblog|example/.test(src)) {
    return false;
  }
  const key = competitorKey(competitor);
  const hosts = OFFICIAL_PRICING_HOSTS[key];
  if (!hosts) return false;
  return hosts.some((h) => src.includes(h)) && /pricing|\/plans|\/plan/.test(src);
}