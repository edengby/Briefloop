import { z } from "zod";

export const PricingRowSchema = z.object({
  planName: z.string().nullable(),
  price: z.number().nullable(),
  currency: z.string().nullable(),
  displayedPriceText: z.string().nullable(),
  displayInterval: z.string().nullable(),
  billingInterval: z.string().nullable(),
  billingCommitment: z.string().nullable(),
  billingBasis: z
    .enum(["flat", "per_seat", "usage", "custom", "unknown"])
    .nullable(),
  priceType: z.enum(["regular", "promotional", "free", "contact", "unknown"]).nullable(),
  evidenceBlockId: z.string().nullable(),
  evidenceText: z.string().nullable(),
  verificationStatus: z.enum(["candidate", "verified", "rejected"]).optional(),
});

export const PricingExtractionResponseSchema = z.object({
  extractionStatus: z.enum(["ok", "partial", "failed", "unavailable"]),
  coverageLimitations: z.array(z.string()).optional(),
  rejectedRows: z.array(z.string()).optional(),
  ambiguityReasons: z.array(z.string()).optional(),
  rows: z.array(PricingRowSchema),
});

export type PricingExtractionResponse = z.infer<typeof PricingExtractionResponseSchema>;
export type PricingExtractionRow = z.infer<typeof PricingRowSchema>;

export const PRICING_EXTRACTION_JSON_SCHEMA = {
  name: "pricing_extraction",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      extractionStatus: { type: "string", enum: ["ok", "partial", "failed", "unavailable"] },
      coverageLimitations: { type: "array", items: { type: "string" } },
      rejectedRows: { type: "array", items: { type: "string" } },
      ambiguityReasons: { type: "array", items: { type: "string" } },
      rows: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            planName: { type: ["string", "null"] },
            price: { type: ["number", "null"] },
            currency: { type: ["string", "null"] },
            displayedPriceText: { type: ["string", "null"] },
            displayInterval: { type: ["string", "null"] },
            billingInterval: { type: ["string", "null"] },
            billingCommitment: { type: ["string", "null"] },
            billingBasis: {
              type: ["string", "null"],
              enum: ["flat", "per_seat", "usage", "custom", "unknown", null],
            },
            priceType: {
              type: ["string", "null"],
              enum: ["regular", "promotional", "free", "contact", "unknown", null],
            },
            evidenceBlockId: { type: ["string", "null"] },
            evidenceText: { type: ["string", "null"] },
          },
          required: [
            "planName",
            "price",
            "currency",
            "displayedPriceText",
            "displayInterval",
            "billingInterval",
            "billingCommitment",
            "billingBasis",
            "priceType",
            "evidenceBlockId",
            "evidenceText",
          ],
        },
      },
    },
    required: [
      "extractionStatus",
      "coverageLimitations",
      "rejectedRows",
      "ambiguityReasons",
      "rows",
    ],
  },
} as const;