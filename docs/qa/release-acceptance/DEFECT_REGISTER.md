# Defect register — release acceptance audit

**Audit:** 2026-12-17 · Severity: P0 release-blocking · P1 high · P2 medium · P3 low

| ID | Sev | Summary | Expected | Actual | Evidence | Release block? | Remediation (approval required) |
|----|-----|---------|----------|--------|----------|----------------|----------------------------------|
| RA-DEF-001 | P0 | Non-reproducible RC | Tagged commit builds and runs live pipeline | `6a43cc9` + **uncommitted** Firecrawl token, OpenAI API, schema fixes | `ENVIRONMENT_FREEZE.md`, `git status` | **Yes** | Commit pipeline fixes; re-run live audit on clean tree |
| RA-DEF-002 | P1 | Partial live collection | Verified pricing for default trio when sites permit access | Run `7d1985dc…` partial; Replit/Bolt blocked; Lovable OK | `COLLECTION_REPORT.md`, `slide-model.json` | **Yes** for “full weekly” claim | Ops/network; optional Playwright fallback; no CAPTCHA bypass |
| RA-DEF-003 | P2 | E2E fixtures without overlay | `capture-fixtures` pass on documented docker quickstart | 2 FAIL without `docker-compose.e2e.yml` mounts | `logs/playwright-e2e.log`, PASS with overlay | No if README documents overlay | Document `docker compose -f docker-compose.yml -f docker-compose.e2e.yml` for e2e |
| RA-DEF-004 | P2 | Decision log drift | Docs match approved OpenAI extraction | `DECISIONS.md` §3 still says no runtime LLM | `DECISIONS.md` vs `PRD.md` AC13 | No | Update decision log (docs only) |
| RA-DEF-005 | P2 | PPTX slide render audit | Each exported slide readable at full resolution in PPT/LO | No LibreOffice/PowerPoint on audit host | `FINAL_RELEASE_REPORT.md` §12 | **Yes** for visual sign-off | External render review of `rendered-pptx/*.pptx` |
| RA-DEF-006 | P1 | Hosted AC09 | Production unattended cron with public URL | Not executed; prior local demo only | `unattended-run-2025-12-15.json` | **Yes** for hosted submission | Deploy + monitor hosted scheduler |
| RA-DEF-007 | P2 | Original invitation email | On-file invitation / 5-min video rule | **Not in repository** | `ASSIGNMENT_COMPLIANCE.md` | No | User confirms against email |
| RA-DEF-008 | P3 | Replit pricing display crop | Presentation crop when full page captured | `pricing-display.png` missing for Replit on live run | artifact export error | No | Region detection fallback labeling |
| RA-DEF-009 | P2 | Isolated QA compose | Dedicated project/volume/port per audit charter | Used existing `loop` stack @3010 | `ENVIRONMENT_FREEZE.md` | No | Re-run with `COMPOSE_PROJECT_NAME` + fresh volume |
| RA-DEF-010 | P3 | OpenAI cost fields | Token cost on run record | Tokens logged in run_events; `cost_usd` often 0 | `inspect-run` events | No | Wire cost estimator |

## Prior defect reconciliation (independent spot-check)

| Prior ID | Claim | This audit |
|----------|-------|------------|
| QA-DEF-001 E2E fixtures | FIXED | **PASS** with e2e overlay; **FAIL** without |
| QA-DEF-P0-001 Lovable Teams | FIXED | **PASS** golden + live Lovable plans (no Teams) |
| QA-DEF-P0-003 blocked = current | FIXED | **PASS** on run `7d1985dc` (challenge labels on homepages) |
| QA-DEF-P0-005 PPTX stretch | FIXED | Not re-rendered in PowerPoint (**BLOCKED**); UI/e2e PASS |
| QA-DEF-007 hosted AC09 | BLOCKED | Still **BLOCKED** |