export type CompetitorTier = "primary" | "lightweight";
export type PageKind = "homepage" | "pricing";

export interface CompetitorConfig {
  id: string;
  name: string;
  tier: CompetitorTier;
  homepageUrl: string;
  /** If unset, discovery heuristics run in Experiment A */
  pricingUrl?: string;
  screenshot?: {
    pricingSectionSelectors?: string[];
    cookieAcceptSelectors?: string[];
  };
}

export const COMPETITORS: CompetitorConfig[] = [
  {
    id: "lovable",
    name: "Lovable",
    tier: "primary",
    homepageUrl: "https://lovable.dev",
    pricingUrl: "https://lovable.dev/pricing",
    screenshot: {
      cookieAcceptSelectors: [
        'button:has-text("Accept")',
        'button:has-text("Accept all")',
      ],
    },
  },
  {
    id: "replit",
    name: "Replit",
    tier: "primary",
    homepageUrl: "https://replit.com",
    pricingUrl: "https://replit.com/pricing",
    screenshot: {
      pricingSectionSelectors: ["main", '[class*="pricing"]', '[data-testid*="pricing"]'],
      cookieAcceptSelectors: ['button:has-text("Accept")', "#onetrust-accept-btn-handler"],
    },
  },
  {
    id: "bolt",
    name: "Bolt",
    tier: "primary",
    homepageUrl: "https://bolt.new",
    pricingUrl: "https://bolt.new/pricing",
    screenshot: {
      cookieAcceptSelectors: ['button:has-text("Accept")'],
    },
  },
  {
    id: "v0",
    name: "v0",
    tier: "lightweight",
    homepageUrl: "https://v0.dev",
    pricingUrl: "https://v0.dev/pricing",
  },
  {
    id: "claude-code",
    name: "Claude Code",
    tier: "lightweight",
    homepageUrl: "https://www.anthropic.com/claude-code",
    pricingUrl: "https://www.anthropic.com/pricing",
  },
  {
    id: "openai-codex",
    name: "OpenAI Codex",
    tier: "lightweight",
    homepageUrl: "https://openai.com/codex/",
    pricingUrl: "https://openai.com/api/pricing/",
  },
];

export function getPrimaryCompetitors(): CompetitorConfig[] {
  return COMPETITORS.filter((c) => c.tier === "primary");
}

export function getCompetitorById(id: string): CompetitorConfig | undefined {
  return COMPETITORS.find((c) => c.id === id);
}