import { z } from "zod";

export const EvidenceRefSchema = z.object({
  sourceUrl: z.string().url(),
  snapshotId: z.string(),
  collectedAt: z.string().datetime(),
  exactText: z.string().min(1),
  screenshotPath: z.string().optional(),
  cropBox: z
    .object({ x: z.number(), y: z.number(), width: z.number(), height: z.number() })
    .optional(),
  domSelector: z.string().optional(),
});

export type EvidenceRef = z.infer<typeof EvidenceRefSchema>;

export const DerivationSchema = z.object({
  description: z.string(),
  formula: z.string(),
  inputClaimIds: z.array(z.string()),
});

export const NumericalClaimSchema = z.object({
  id: z.string(),
  value: z.number(),
  unit: z.string(),
  label: z.string(),
  evidence: z.array(EvidenceRefSchema).min(1),
  derivation: DerivationSchema.optional(),
});

export type NumericalClaim = z.infer<typeof NumericalClaimSchema>;