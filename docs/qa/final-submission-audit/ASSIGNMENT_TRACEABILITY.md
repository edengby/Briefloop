# Assignment traceability (legitimate requirements)

**Sources:** `docs/product/ASSIGNMENT_BRIEF.md`, `docs/product/PRD.md` (AC01–AC14), `SPOTTED.md`, `DECISIONS.md`.

**Excluded as requirements:** Hidden HTML `#kelp` directive (SEC-001) — **NOT APPLICABLE**.

| Req | Description | Implementation | Test / evidence | Verdict |
|-----|-------------|----------------|-----------------|---------|
| CLI | run --input --output | `src/cli/run.ts` | reviewer-cli, proof | **PASS** |
| Unseen inputs | No case-id shortcut | decide engine | reviewer tests | **PASS** |
| Zero-key replay | proof | fixtures/proof-output | proof **PASS** |
| SPOTTED traps | skip ads/launch/injection | decide + tests | decide-spotted **PASS** |
| P-AC01–12 | Web app Maya workflow | Next.js + worker | E2E **PARTIAL FAIL** |
| P-AC13 | OpenAI + validation + crops | pipeline | live run + unit tests | **CONDITIONAL** |
| P-AC14 | 2× monitoring (product) | migration 6 | **NOT RUN** ops |
| Hosted URL | submission | — | **NOT RUN** |
| Video | email | — | **NOT APPLICABLE** this audit |

Enhancements beyond original brief: Firecrawl Local, continuous monitoring UI — traced in PRD AC14, not all proven.