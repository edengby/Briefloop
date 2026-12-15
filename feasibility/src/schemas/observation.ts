import { z } from "zod";

export const RenderModeSchema = z.enum(["http", "playwright"]);
export type RenderMode = z.infer<typeof RenderModeSchema>;

export const CompetitorPageObservationSchema = z.object({
  competitorId: z.string(),
  pageKind: z.enum(["homepage", "pricing"]),
  requestedUrl: z.string().url(),
  finalUrl: z.string().url(),
  httpStatus: z.number().int(),
  durationMs: z.number(),
  renderMode: RenderModeSchema,
  jsRequired: z.boolean(),
  meaningfulContent: z.boolean(),
  authRequired: z.boolean(),
  cookieBanner: z.boolean(),
  antiBotSignals: z.array(z.string()),
  geoCurrencyNotes: z.array(z.string()),
  collectionRestrictions: z.array(z.string()),
  recommendedMethod: RenderModeSchema,
  rawHtmlPath: z.string().optional(),
  visibleTextLength: z.number().optional(),
  title: z.string().optional(),
  error: z.string().optional(),
  runId: z.string(),
  snapshotId: z.string(),
  collectedAt: z.string().datetime(),
});

export type CompetitorPageObservation = z.infer<typeof CompetitorPageObservationSchema>;