/** Shape coverage notes for the weekly summary slide (Maya-facing). */
export function formatExecutiveCoverageGaps(
  gaps: string[] | undefined,
  opts: {
    partialWarning?: string;
    pricingVerifiedByCompetitor: { name: string; verified: boolean; homepageOk: boolean }[];
  },
): string[] {
  const lines: string[] = [];

  for (const c of opts.pricingVerifiedByCompetitor) {
    if (c.verified) {
      lines.push(`${c.name}: verified pricing captured.`);
    } else if (!c.homepageOk) {
      lines.push(`${c.name}: homepage blocked or unverified; pricing status see limitations below.`);
    } else {
      lines.push(`${c.name}: pricing not fully verified this run.`);
    }
  }

  if (opts.partialWarning) {
    lines.push(opts.partialWarning);
  }

  const technical = (gaps ?? []).filter((g) => {
    if (/pricing extraction:/i.test(g) && /evidence-block/i.test(g)) return false;
    return true;
  });

  for (const g of technical.slice(0, 6)) {
    lines.push(g.replace(/^(\w+)\s+pricing extraction:\s*/i, "$1: "));
  }

  return [...new Set(lines)].slice(0, 10);
}