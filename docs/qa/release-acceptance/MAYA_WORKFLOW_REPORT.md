# Maya workflow evaluation

**Persona:** Head of Growth (non-technical)  
**Method:** Structured walkthrough mapped to PRD + automated e2e coverage; **not** a timed usability lab.

## Task checklist

| Step | Task | Automated proxy | Result |
|------|------|-----------------|--------|
| 1 | Sign in | `e2e/auth.spec.ts` | **Pass** |
| 2 | Find latest weekly briefing | `viewer.spec.ts`, workspace-nav | **Pass** (fixture/history) |
| 3 | Understand what changed | summary slide + partial labels | **Pass** on live run (no findings first run; gaps visible) |
| 4 | Spot uncertainty | coverageGaps, freshnessLabel | **Pass** (Replit/Bolt blocked text) |
| 5 | Evidence for a change | scenarios A + evidence drawer e2e | **Pass** (controlled); live run had **no** price deltas |
| 6 | Navigate homepage/pricing slides | viewer keyboard + thumbs | **Pass** |
| 7 | Download PPTX | `viewer.spec.ts` download | **Pass** |
| 8 | Review exported deck | PPTX binary render | **BLOCKED** on audit host |
| 9 | New manual briefing | `generation.spec.ts` | **Pass** |
| 10 | Add/update competitor | `settings.spec.ts` | **Pass** |
| 11 | Confirm schedule | settings schedule section | **Pass** (UI); unattended hosted **pending** |

## Trust assessment

| Question | Assessment |
|----------|------------|
| Trust every number? | **Only verified rows** — on live run, trust Lovable pricing only; others explicitly unverified/stale |
| Eliminates screenshot work? | **Yes when collection succeeds** (display crops + deck); **no** when sites block — Maya must manual-verify |
| Leadership-ready deck? | **Conditional** — seven slides export; readability depends on capture success |
| Unchanged vs missing? | Summary distinguishes `first_run`, `partialWarning`, `pricingVerified` — **good** |

## Efficiency

**Not measured.** No 120→15 minute human study. Background run ~24s observed; active clicks not counted.

## Verdict

**CONDITIONAL GO** for Maya-style review **if** she treats partial/blocked slides as manual follow-up (matches product rules).