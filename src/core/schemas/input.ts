import { z } from "zod";

export const KnownSignalTypeSchema = z.enum(["pricing", "ad", "launch"]);

export const SignalSchema = z.object({
  id: z.string().min(1),
  /** Known types are handled in the decision engine; unknown strings are valid at parse time. */
  type: z.string().min(1),
  competitor: z.string().optional(),
  source: z.string().optional(),
  text: z.string().optional(),
}).passthrough();

export const BrandSchema = z
  .object({
    name: z.string().optional(),
    voice: z.string().optional(),
    banned_words: z.array(z.string()).optional(),
  })
  .passthrough();

export const CasesInputSchema = z.object({
  week: z.string().optional(),
  timezone: z.string().optional(),
  brand: BrandSchema.optional(),
  config: z.record(z.unknown()).optional(),
  sources: z.array(z.string()).optional(),
  signals: z.array(SignalSchema).min(1),
  quality_metric_hint: z.string().optional(),
  nice_to_have: z.array(z.string()).optional(),
  output: z.record(z.unknown()).optional(),
}).passthrough();

export function isKnownSignalType(type: string): type is z.infer<typeof KnownSignalTypeSchema> {
  return KnownSignalTypeSchema.safeParse(type).success;
}

export type CasesInput = z.infer<typeof CasesInputSchema>;

export function assertUniqueSignalIds(input: CasesInput): void {
  const seen = new Set<string>();
  for (const s of input.signals) {
    if (seen.has(s.id)) {
      throw new Error(`Duplicate signal id: ${s.id}`);
    }
    seen.add(s.id);
  }
}