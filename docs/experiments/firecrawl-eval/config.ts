/** Pinned Firecrawl release for reproducible self-host evaluation. */
export const FIRECRAWL_PINNED_TAG = "v2.11.162";

export const FIRECRAWL_LOCAL_ENV = {
  FIRECRAWL_CLOUD: "off",
} as const;

export type PageKind = "home" | "pricing";

export type Target = {
  competitorId: "lovable" | "replit" | "bolt";
  name: string;
  kind: PageKind;
  url: string;
  siteHook: "lovable" | "replit" | "bolt";
};

export const TARGETS: Target[] = [
  {
    competitorId: "lovable",
    name: "Lovable",
    kind: "home",
    url: "https://lovable.dev/",
    siteHook: "lovable",
  },
  {
    competitorId: "lovable",
    name: "Lovable",
    kind: "pricing",
    url: "https://lovable.dev/pricing",
    siteHook: "lovable",
  },
  {
    competitorId: "replit",
    name: "Replit",
    kind: "home",
    url: "https://replit.com/",
    siteHook: "replit",
  },
  {
    competitorId: "replit",
    name: "Replit",
    kind: "pricing",
    url: "https://replit.com/pricing",
    siteHook: "replit",
  },
  {
    competitorId: "bolt",
    name: "Bolt",
    kind: "home",
    url: "https://bolt.new/",
    siteHook: "bolt",
  },
  {
    competitorId: "bolt",
    name: "Bolt",
    kind: "pricing",
    url: "https://bolt.new/pricing",
    siteHook: "bolt",
  },
];

export const ROUNDS = 3;