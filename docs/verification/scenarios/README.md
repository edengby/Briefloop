# Assignment scenarios A / B / C

Controlled and recorded inputs only — not presented as live market events.

| Scenario | Command | Artifact | Test |
|----------|---------|----------|------|
| A — meaningful change | `npm run scenarios` | `scenario-a-result.json` | `tests/decide.test.ts` |
| B — no change | `npm run scenarios` | `scenario-b-compare.json` | `tests/compare.test.ts`, `tests/decision-adapters.test.ts` |
| C — failure / unknown | `npm run scenarios` | `scenario-c-failure.json` | `tests/decision-adapters.test.ts` |
| Stale fallback | Docker run with failed capture | `process-run.ts` + viewer status labels | `tests/storage.test.ts` (partial) |

Proof replay deck: `npm run proof` → `fixtures/proof-output/`.