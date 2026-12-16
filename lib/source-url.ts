const EPHEMERAL_QUERY_KEYS =
  /^(?:__cf_chl_|cf_chl_|_cf_chl|cf_clearance|cf_bm|__cf_bm|token|challenge)/i;

/** Visible deck / evidence link — stable configured URL without challenge tokens. */
export function presentationSourceUrl(requestedUrl: string, finalUrl?: string): string {
  const pick = requestedUrl?.trim() || finalUrl?.trim() || "";
  if (!pick) return "";
  try {
    const u = new URL(pick);
    const kept = new URLSearchParams();
    u.searchParams.forEach((value, key) => {
      if (!EPHEMERAL_QUERY_KEYS.test(key)) kept.set(key, value);
    });
    u.search = kept.toString() ? `?${kept.toString()}` : "";
    u.hash = "";
    return u.toString();
  } catch {
    return pick.split("?")[0] ?? pick;
  }
}