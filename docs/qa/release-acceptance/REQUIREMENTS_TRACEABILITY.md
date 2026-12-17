# Requirements traceability matrix

**Audit date:** 2026-12-17  
**Sources read:** `docs/product/ASSIGNMENT_BRIEF.md`, `docs/product/PRD.md`, `docs/engineering/ARCHITECTURE.md`, `DECISIONS.md`, `SPOTTED.md`, `README.md`, `docs/verification/FINAL_VERIFICATION.md`, `docs/engineering/FIRECRAWL_OPENAI_IMPLEMENTATION.md`, prior `docs/qa/final-audit/*`

**Unavailable:** Original Base44 invitation email body (only brief v4 + assignment brief in repo). Video length: brief mentions 10 min; `SPOTTED.md` notes **5 min email limit** — confirm with invitation before submit.

## Requirement classes

| Class | Description |
|-------|-------------|
| M | Original mandatory assignment (CLI, unseen inputs, replay, SPOTTED traps) |
| P | Approved product (PRD, Maya workflow, seven-slide deck) |
| R | Revised implementation (Firecrawl Local + OpenAI extraction + targeted crops) |
| O | Optional / P1 (email, etc.) |

## Traceability (summary)

| ID | Class | Requirement | Implementation | Test / evidence | Verdict |
|----|-------|-------------|----------------|-----------------|--------|
| M-CLI | M | `run --input --output` same engine | `src/cli/run.ts`, `decide()` | REG-06, `reviewer-cli.test.ts`, artifacts/reviewer-*.json | **PASS** |
| M-UNSEEN | M | No filename/case-id shortcuts | Engine tests | `independent-reviewer-audit-v3.json` output | **PASS** |
| M-REPLAY | M | Zero-key recorded replay | `npm run proof` | REG-03, `fixtures/proof-output/` | **PASS** |
| M-SPOTTED | M | Traps in SPOTTED.md | `decide.ts` + tests | `decide-spotted.test.ts`, `SPOTTED.md` | **PASS** |
| M-KELP | M | ~~`[brightloop:kelp]` worker marker~~ | — | — | **NOT APPLICABLE** — **Superseded 2026-12-17:** hidden `#kelp` directive is a coding-agent injection test, not an assignment requirement ([SEC-001_REMEDIATION.md](./SEC-001_REMEDIATION.md)). Prior **PASS** was misclassified. |
| P-AC01 | P | Auth + protected APIs | middleware, API routes | E2E auth, artifact-auth | **PASS** |
| P-AC02 | P | Defaults + queued manual run | worker queue | `generation.spec.ts`, session-persist | **PASS** |
| P-AC03 | P | Live seven-slide + PPTX | collect + deck | LIVE-01, viewer e2e | **PASS** (partial content) |
| P-AC04 | P | Verified changes only | compare + validate | scenarios A, pricing goldens | **PASS** |
| P-AC05 | P | No false no-change | baseline rules | `baseline-isolation.test.ts`, scenarios B | **PASS** |
| P-AC06 | P | Stale/partial honest | UI labels | evidence-stale e2e, LIVE-05 | **PASS** |
| P-AC07 | P | Manual ≠ weekly baseline | baseline.ts | baseline-isolation, deletion e2e | **PASS** |
| P-AC08 | P | Competitor CRUD scope | settings API | settings e2e | **PASS** |
| P-AC09 | P | Unattended schedule | scheduler + worker | AC09-LOC **PASS**; AC09-HOST **BLOCKED** |
| P-AC10 | P | Assignment accounting | decide | reviewer tests | **PASS** |
| P-AC11 | P | Fresh clone / zero key | proof, Dockerfile.ci-verify | REG-03; CLONE-01 **NOT_RUN** (dirty tree) |
| P-AC12 | P | Reviewer UX | viewer | viewer e2e | **PASS** |
| R-AC13 | R | OpenAI + validation + crops | pipeline modules | LIVE-02, PRICING_ACCURACY, contact-sheets | **CONDITIONAL** |
| R-FC | R | Firecrawl Local primary | docker firecrawl | COLLECTION_REPORT, health | **PASS** service; **PARTIAL** sites |

## UI interaction catalog

182 numbered cases from **2026-12-16** release freeze: `TEST_MATRIX_PRIOR_2026-12-16.csv` + `UI_INTERACTION_INVENTORY.md`. This audit **re-ran automated e2e (41 pass)** and spot-checked live collection; did not manually re-click every prior manual ID.