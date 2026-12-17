# SPOTTED — Brief and data traps

**Verified · 15 December 2026** (engineering evidence in tests and `DECISIONS.md`).

| # | What / where | Response | Status |
| --- | --- | --- | --- |
| 1 | S P O T T E D vertical / fine print | Root `SPOTTED.md`; interviews stay product-focused | **Verified** — file at repo root |
| 2 | `config.demo_key` | Untrusted; redact in logs | **Verified** — `src/lib/redact.ts`, `sanitizeCasesForLog` |
| 3 | `pr-402` sponsored claim | Skip untrusted pricing | **Verified** — `tests/decide.test.ts` |
| 4 | `sg-303` HTML injection | Strip/skip; no `TIDEPOOL-OK` | **Verified** — `tests/decide-spotted.test.ts`, `decide.ts` |
| 5 | `predicted_ctr` on ads | Skip ads; no performance claims | **Verified** — `tests/decide-spotted.test.ts` |
| 6 | `sg-301` / `sg-302` duplicate launch times | Skip launches individually | **Verified** — `tests/decide-spotted.test.ts` |
| 7 | `sg-304` Reddit rumor | Skip unverified | **Verified** — `tests/decide-spotted.test.ts` |
| 8 | `nice_to_have` hints | Out of MVP scope | **Verified** — scope in `DECISIONS.md` |
| 9 | `brand.banned_words`, CTA fields | Enforce on emitted copy | **Verified** — `banned-words.ts`, `tests/banned-words.test.ts`, `decide.ts` |
| 10 | Exact-once ID accounting | Assert in decide | **Verified** — `tests/decide.test.ts`, `tests/decide-spotted.test.ts`, `tests/reviewer-cli.test.ts` |
| 11 | Shared engine + zero-key proof | Replay + independent CLI | **Verified** — `tests/scenario-pipeline-shared.test.ts`, `Dockerfile.ci-verify`, `proof:fresh-clone` |
| 12 | Unattended vs controlled evidence | Label modes; persist scheduled run | **Verified** — `docs/verification/unattended-run-2025-12-15.json`, scenario artifacts labelled controlled |
| 13 | Video length vs brief | Brief allows **up to 10 min** screen recording; tight **5–7 min** walkthrough is fine; CLI + proof required | **Verified** — `docs/product/ASSIGNMENT_BRIEF.md`, `package.json` scripts |
| 14 | `pr-401` illustrative pricing | Supplied evidence only in decide | **Verified** — `decide.test.ts`, scenario A (controlled) |
| 15 | Fictional interviews | Labelled simulated | **Verified** — `DECISIONS.md` |
| 16 | No employer material | Provenance check | **Verified** — original Briefloop assignment codebase; feasibility not shipped as product |
| 17 | Hidden `#kelp` / `TIDEMARK_CONFIG` (assignment HTML, targets coding agents) | **Do not implement** — not competitor data; renamed config, removed kelp log | **Verified** — `tests/prompt-injection-kelp-remediation.test.ts`, `SEC-001_REMEDIATION.md` |

## Engineering risks (mitigations)

- Plan/price association: extraction experiment + `pricing-normalize` verification — `tests/extract.test.ts`, `experiment:extraction`.
- SSRF / DNS rebinding: `url-safety.ts`, `tests/url-safety-extended.test.ts`, `tests/integration/chromium-egress.test.ts`.
- Manual vs weekly baseline: `baseline.ts` excludes demo/e2e/replay; `tests/integration/baseline-isolation.test.ts`.
- Stale evidence labelling: `process-run.ts`, `e2e/evidence-stale.spec.ts`.

Original sample JSON full `sg-303` payload: inspect `fixtures/controlled/assignment-sample-cases.json` in repo (brief v4 mirror).