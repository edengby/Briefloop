import { z } from "zod";

export const SignalTypeSchema = z.enum(["pricing", "ad", "launch"]);
export type SignalType = z.infer<typeof SignalTypeSchema>;

export const SignalSchema = z.object({
  id: z.string(),
  type: SignalTypeSchema,
  competitorId: z.string().optional(),
  payload: z.record(z.unknown()).optional(),
});

export type Signal = z.infer<typeof SignalSchema>;

export const DecisionItemSchema = z.object({
  id: z.string(),
  source_ids: z.array(z.string()).min(1),
  confidence: z.number().min(0).max(1),
  action: z.string(),
  why: z.string(),
  source_urls: z.array(z.string().url()).optional(),
  evidence_snapshot_ids: z.array(z.string()).optional(),
});

export const SkippedSignalSchema = z.object({
  id: z.string(),
  reason: z.string(),
});

export const AssignmentOutputSchema = z.object({
  built_for: z.literal("maya"),
  items: z.array(DecisionItemSchema),
  skipped: z.array(SkippedSignalSchema),
  run: z.object({
    started_at: z.string().datetime(),
    cost_usd: z.number().nullable(),
    errors: z.array(z.string()),
  }),
});

export type AssignmentOutput = z.infer<typeof AssignmentOutputSchema>;

export const ChangeClassificationSchema = z.enum([
  "meaningful",
  "no_relevant_change",
  "cosmetic",
  "baseline",
  "incomplete",
  "failed_collection",
]);

export type ChangeClassification = z.infer<typeof ChangeClassificationSchema>;