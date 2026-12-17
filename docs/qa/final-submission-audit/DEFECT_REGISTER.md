# Defect register — final submission audit

| ID | Sev | Summary | Status | Evidence |
|----|-----|---------|--------|----------|
| FSA-P0-001 | P0 | Dirty working tree at audit | OPEN | `ENVIRONMENT_FREEZE.md` |
| FSA-P0-002 | P0 | No clean isolated DB volume for final sign-off | OPEN | `verify:docker` reports 50 presentations |
| FSA-P0-003 | P0 | §14 Tuesday–Monday promotion scenario not executed | NOT RUN | — |
| FSA-P1-001 | P1 | Playwright `settings` — dual checkbox strict mode | REGRESSION | `test-results/settings-*` |
| FSA-P1-002 | P1 | `capture-fixtures` e2e without fixture mounts on live stack | STILL PRESENT | 2 FAIL |
| FSA-P1-003 | P1 | Live Replit collection blocked | LIMITATION | 3/3 live rounds |
| FSA-P1-004 | P1 | Twice-daily monitoring not scheduler-proven | NOT RUN | — |
| FSA-P2-001 | P2 | Lovable homepage intermittent challenge | LIMITATION | run `07d84f84` |
| FSA-P2-002 | P2 | PPTX slide PNG / LibreOffice render | BLOCKED | — |
| FSA-P2-003 | P2 | Visual screenshots 1440/1280/1920 full matrix | NOT RUN | — |
| FSA-P3-001 | P3 | Stray file `{m.runMigrations()` in repo root | OPEN | git status |

## SEC-001 (prior audit)

| ID | Summary | Status |
|----|---------|--------|
| SEC-001 | Hidden kelp / TIDEMARK | **FIXED AND RETESTED** at `f93f7c7` — see `../release-acceptance/SEC-001_REMEDIATION.md` |