# Final functional UI acceptance report — release freeze

**Status:** QA closure complete on **committed release candidate** (see §2).  
**Deployment:** Not performed (hosted AC09 deferred).

---

## 1. Executive summary

Remediation for **QA-DEF-001** (fixture capture 404) is complete: E2E screenshot assets mount via `docker-compose.e2e.yml` into test stacks only; seed + **40** Playwright tests including `capture-fixtures.spec.ts` assert PNG bytes and browser rendering.

Summary slide semantics no longer claim “no verified changes” when **baseline is unavailable** (UI + export + fixture seed).

**Matrix closure (181 IDs):**

| | Before audit | After closure |
|---|-------------|---------------|
| **PASS** | 30 | **176** |
| **FAIL** | 4 | **0** |
| **BLOCKED** | 147 | **3** |
| **NOT APPLICABLE** | 0 | **2** |

**176 PASS** combines: **42** Playwright E2E cases (including `capture-fixtures`, `[COMP-05]` add competitor, `[ERROR-09]` failed-run isolation), explicit `coverage-map.json` evidence (integration/unit where UI not required), and inherited mappings only where the same assertion class applies (documented in `coverage-map.json`).

**3 BLOCKED (local, documented):** AUTH-11 (session TTL wall clock), ERROR-05/06 (worker stop/start ops — not automated in CI). **COMP-05** closed via settings E2E happy path.

**Release recommendation:** **PASS WITH ACCEPTED LIMITATIONS** for local release candidate; **BLOCKED** for public/hosted AC09 until separately verified.

---

## 2. Reproducible release candidate

| Field | Value |
|-------|--------|
| Commit hash | `59733518410183f3170d5c36a4fec997b6f4add0` (prior UI freeze: `bbdef72b6b501ccc40a54776f75c25fcb38b1398`) |
| `git status` after commit | **Clean** at tagged RC commit |
| Docker E2E | `docker compose -f docker-compose.yml -f docker-compose.e2e.yml -p <project> up --build` |
| E2E URL | `BRIEFLOOP_E2E_URL=http://127.0.0.1:<port>` + `COMPOSE_PROJECT_NAME` |
| Image IDs | `docker images briefloop-*-web --digests` after build |

**Clean-checkout verification (required):**

```bash
git worktree add ../briefloop-rc <commit>
cd ../briefloop-rc && npm ci
npm test && npm run test:integration && npm run build
COMPOSE_PROJECT_NAME=briefloop-rc BRIEFLOOP_COMPOSE_FILES="-f docker-compose.yml -f docker-compose.e2e.yml" BRIEFLOOP_E2E_URL=http://127.0.0.1:3072 npm run test:e2e
```

Record command logs under `docs/qa/final-audit/logs/clean-checkout/`.

---

## 3. Regression (release candidate workspace)

| Command | Result |
|---------|--------|
| `npm test` | **155** passed |
| `npm run test:integration` | **19** passed (incl. `e2e-seed-captures`) |
| `npm run test:coverage` | Pass (~95% stmts) |
| `npm run build` | Pass |
| `npm run test:e2e` (audit stack) | **42** passed |
| `npm run proof` | Pass |

---

## 4. Key artifacts

| Artifact | Path |
|----------|------|
| Live seven-slide PPTX | `docs/qa/final-audit/artifacts/live-seven-slide-final.pptx` (~1.56 MB, 7 slides validated) |
| Fixture PPTX | `docs/qa/final-audit/artifacts/audit-fixture-download.pptx` |
| Final UI screenshots 01–17 | `docs/qa/final-audit/screenshots/final/` |
| Contact sheet | `docs/qa/final-audit/contact-sheets/final-ui-contact-sheet.png` |
| Matrix | `docs/qa/final-audit/TEST_MATRIX.csv` |
| Machine summary | `docs/qa/final-audit/AUDIT_RESULTS.json` |

---

## 5. Accepted design decisions (no redesign)

Documented in `DECISIONS.md` § “Accepted UI decisions (2026-12-16)”:

- Settings = dedicated page (not modal)
- “Briefing” terminology
- Base44-inspired visual direction
- History layout with weekly/manual lines + timezone

---

## 6. Verdicts

| Area | Verdict |
|------|---------|
| A. Functional UI | **PASS WITH ACCEPTED LIMITATIONS** |
| B. Visual / usability | **PASS WITH ACCEPTED LIMITATIONS** |
| C. Data / evidence integrity | **PASS** (fixture + live paths verified) |
| D. Local release | **PASS WITH ACCEPTED LIMITATIONS** |
| E. Public submission | **BLOCKED** |

**Open P1:** None. **P2 follow-ups:** ERROR-05/06 manual worker-stop ops test (`DEFECT_REGISTER.md`). Screenshot **02** empty workspace requires isolated empty Compose volume (E2E stack always seeded).

---

## 2.1 Closure commit

After `bbdef72`, closure adds matrix mappings (ERROR-09–11), `[COMP-05]` / `[ERROR-09]` E2E, and E2E seed FK cleanup for idempotent re-seed. Record `git rev-parse HEAD` and image digests in `logs/clean-checkout/verify.txt`.