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

export const PromotionTypeSchema = z.enum([
  "temporary_discount",
  "limited_time_promotion",
  "introductory_pricing",
  "free_trial_extension",
  "bonus_credits",
  "annual_subscription_discount",
  "promotional_coupon",
  "billing_condition_change",
  "other",
]);

export const PromotionRowSchema = z.object({
  planName: z.string().nullable(),
  promotionTitle: z.string().nullable(),
  promotionType: PromotionTypeSchema.nullable(),
  originalPrice: z.number().nullable(),
  promotionalPrice: z.number().nullable(),
  currency: z.string().nullable(),
  discountPercent: z.number().nullable(),
  billingInterval: z.string().nullable(),
  billingBasis: z
    .enum(["flat", "per_seat", "usage", "custom", "unknown"])
    .nullable(),
  eligibilityRestrictions: z.string().nullable(),
  promotionalCode: z.string().nullable(),
  explicitStartDate: z.string().nullable(),
  explicitExpirationDate: z.string().nullable(),
  supportingSourceText: z.string().nullable(),
  evidenceBlockId: z.string().nullable(),
});

export const PricingExtractionResponseSchema = z.object({
  extractionStatus: z.enum(["ok", "partial", "failed", "unavailable"]),
  coverageLimitations: z.array(z.string()).optional(),
  rejectedRows: z.array(z.string()).optional(),
  ambiguityReasons: z.array(z.string()).optional(),
  rows: z.array(PricingRowSchema),
  promotions: z.array(PromotionRowSchema).optional(),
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
      promotions: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            planName: { type: ["string", "null"] },
            promotionTitle: { type: ["string", "null"] },
            promotionType: {
              type: ["string", "null"],
              enum: [
                "temporary_discount",
                "limited_time_promotion",
                "introductory_pricing",
                "free_trial_extension",
                "bonus_credits",
                "annual_subscription_discount",
                "promotional_coupon",
                "billing_condition_change",
                "other",
                null,
              ],
            },
            originalPrice: { type: ["number", "null"] },
            promotionalPrice: { type: ["number", "null"] },
            currency: { type: ["string", "null"] },
            discountPercent: { type: ["number", "null"] },
            billingInterval: { type: ["string", "null"] },
            billingBasis: {
              type: ["string", "null"],
              enum: ["flat", "per_seat", "usage", "custom", "unknown", null],
            },
            eligibilityRestrictions: { type: ["string", "null"] },
            promotionalCode: { type: ["string", "null"] },
            explicitStartDate: { type: ["string", "null"] },
            explicitExpirationDate: { type: ["string", "null"] },
            supportingSourceText: { type: ["string", "null"] },
            evidenceBlockId: { type: ["string", "null"] },
          },
          required: [
            "planName",
            "promotionTitle",
            "promotionType",
            "originalPrice",
            "promotionalPrice",
            "currency",
            "discountPercent",
            "billingInterval",
            "billingBasis",
            "eligibilityRestrictions",
            "promotionalCode",
            "explicitStartDate",
            "explicitExpirationDate",
            "supportingSourceText",
            "evidenceBlockId",
          ],
        },
      },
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
      "promotions",
    ],
  },
} as const;