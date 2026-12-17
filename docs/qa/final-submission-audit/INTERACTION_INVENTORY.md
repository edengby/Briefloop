# Interaction inventory

**Full prior inventory:** `../release-acceptance/UI_INTERACTION_INVENTORY.md` (2026-12-17).

**This audit:** Re-ran Playwright on `3010` — **38 passed / 3 failed / 1 skipped** (with e2e compose env var; fixture mount not applied to running containers).

### New / changed since prior inventory

| ID | Control | Expected | Result |
|----|---------|----------|--------|
| NAV-MA | Market activity sidebar link | Opens feed | **NOT RUN** manual |
| SET-MON | Monitoring enable + hours | Persist settings | **NOT RUN** |
| SET-WEEK | Weekly schedule checkbox | Show next run | **FAIL** — strict mode 2 checkboxes |
| MA-FILTER | Market activity filters | Filter API | **NOT RUN** |

All other controls: inherit prior inventory status **NOT RETESTED** unless covered by passing E2E specs this run.