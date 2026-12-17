/** Browser-side pricing card union clip (injected via page.evaluate). */
export type PricingClipRect = { x: number; y: number; width: number; height: number };

export function pricingClipRectInDocument(): PricingClipRect | null {
  const PLAN = /\b(Free|Pro|Business|Enterprise|Teams|Starter|Hobby|Core)\b/i;

  function isFaqOrCookie(el: Element): boolean {
    let node: Element | null = el;
    for (let depth = 0; depth < 14 && node; depth += 1) {
      const id = `${node.id ?? ""} ${(node as HTMLElement).className ?? ""}`.toLowerCase();
      if (/faq|cookie|consent|accordion|banner/i.test(id)) return true;
      const aria = (node.getAttribute("aria-label") ?? "").toLowerCase();
      if (/cookie|consent/i.test(aria)) return true;
      node = node.parentElement;
    }
    const sample = (el.textContent ?? "").slice(0, 320).toLowerCase();
    if (/frequently asked|^faq\b|cookie preferences|reject all|accept all/i.test(sample)) {
      return true;
    }
    return false;
  }

  function isPricingCard(el: Element): boolean {
    if (isFaqOrCookie(el)) return false;
    const t = (el.textContent ?? "").replace(/\s+/g, " ");
    if (t.length < 15 || t.length > 1_400) return false;
    if (/frequently asked questions/i.test(t)) return false;
    const prices = t.match(/(?:US\$|\$|€|£)\s*\d[\d,]*(?:\.\d+)?/g) ?? [];
    if (prices.length < 1) return false;
    if (!PLAN.test(t)) return false;
    if (!/\/month|per seat|billed monthly|monthly credits|yearly/i.test(t) && prices.length < 1) {
      return false;
    }
    return true;
  }

  const headings = [...document.querySelectorAll("h1, h2, h3, h4")];
  const pricingHeading = headings.find((h) => /^pricing$/i.test((h.textContent ?? "").trim()));
  if (pricingHeading) {
    pricingHeading.scrollIntoView({ block: "start", behavior: "instant" as ScrollBehavior });
  } else {
    window.scrollTo(0, Math.max(0, document.body.scrollHeight * 0.12));
  }

  const candidates: Element[] = [];
  for (const sel of [
    '[class*="plan" i]',
    '[class*="pricing" i]',
    '[class*="tier" i]',
    '[data-testid*="plan" i]',
    '[data-testid*="pricing" i]',
    "article",
    "section",
  ]) {
    try {
      document.querySelectorAll(sel).forEach((el) => candidates.push(el));
    } catch {
      /* ignore invalid selectors in older engines */
    }
  }

  const cards = [...new Set(candidates)].filter(isPricingCard);
  if (cards.length === 0) return null;

  const scrollY = window.scrollY;
  const rects = cards.map((el) => {
    const r = el.getBoundingClientRect();
    return {
      top: r.top + scrollY,
      bottom: r.bottom + scrollY,
      left: r.left,
      right: r.right,
    };
  });

  const top = Math.min(...rects.map((r) => r.top));
  const bottom = Math.max(...rects.map((r) => r.bottom));
  const pad = 40;
  const width = Math.min(1280, document.documentElement.clientWidth || 1280);
  const y = Math.max(0, top - pad);
  const height = Math.min(
    document.documentElement.scrollHeight - y,
    Math.max(480, bottom - top + pad * 2),
  );
  if (height < 320) return null;
  return { x: 0, y, width, height };
}