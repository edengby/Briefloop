import { z } from "zod";

export const DecisionItemSchema = z.object({
  id: z.string(),
  source_ids: z.array(z.string()).min(1),
  confidence: z.number().min(0).max(1),
  action: z.string(),
  why: z.string(),
  competitor: z.string().optional(),
  change_type: z.string().optional(),
  previous: z.unknown().optional(),
  current: z.unknown().optional(),
  evidence: z.unknown().optional(),
  evidence_mode: z.string().optional(),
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