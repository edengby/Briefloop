import { z } from "zod";
import { EvidenceRefSchema } from "./evidence.js";

export const PriceValueSchema = z.union([
  z.object({
    kind: z.literal("known"),
    amount: z.number(),
    currency: z.string(),
    interval: z.enum(["monthly", "annual", "one_time", "usage", "unknown"]),
    rawText: z.string(),
    monthlyEquivalent: z.number().optional(),
    annualCommitmentRequired: z.boolean().optional(),
  }),
  z.object({
    kind: z.literal("contact_sales"),
    rawText: z.string(),
  }),
  z.object({
    kind: z.literal("unknown"),
    rawText: z.string().optional(),
  }),
]);

export type PriceValue = z.infer<typeof PriceValueSchema>;

export const PricingPlanRowSchema = z.object({
  competitorId: z.string(),
  product: z.string().optional(),
  planName: z.string(),
  price: PriceValueSchema,
  perUser: z.boolean().optional(),
  perWorkspace: z.boolean().optional(),
  freeTier: z.boolean().optional(),
  enterprise: z.boolean().optional(),
  usageLimits: z.string().optional(),
  credits: z.string().optional(),
  sourceUrl: z.string().url(),
  collectedAt: z.string().datetime(),
  supportingText: z.string(),
  evidence: EvidenceRefSchema,
  extractionMethod: z.enum(["dom", "llm", "hybrid", "manual"]),
});

export type PricingPlanRow = z.infer<typeof PricingPlanRowSchema>;

export const HomepageFieldSchema = z.object({
  value: z.string(),
  evidence: EvidenceRefSchema,
});

export const HomepageFieldsSchema = z.object({
  competitorId: z.string(),
  sourceUrl: z.string().url(),
  collectedAt: z.string().datetime(),
  headline: HomepageFieldSchema.optional(),
  subheadline: HomepageFieldSchema.optional(),
  primaryCta: HomepageFieldSchema.optional(),
  positioning: HomepageFieldSchema.optional(),
  features: z.array(HomepageFieldSchema).optional(),
  extractionMethod: z.enum(["dom", "llm", "hybrid"]),
});

export type HomepageFields = z.infer<typeof HomepageFieldsSchema>;