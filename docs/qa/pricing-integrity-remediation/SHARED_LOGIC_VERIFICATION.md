# Shared logic verification

| Path | Uses shared compare / decide? |
|------|-------------------------------|
| Reviewer CLI (`src/cli/run.ts` → `decide`) | Yes — updated billing + commercial rules |
| Weekly deck worker (`process-run.ts`) | `comparePricingEvidence` + extraction validation (unchanged entry, same compare module) |
| OpenAI extraction | Still validates rows via `validateExtractionCandidates`; interval guards apply when claims are built from extracted plans |
| DOM extraction | Same inventory → `comparePricingEvidence` |
| Monitoring / market events | Still fed from extraction promotions + compare findings (no parallel decision engine) |

**Principle:** No fixture-specific branches. Commercial classification is generic pattern-based on official pricing signal text.