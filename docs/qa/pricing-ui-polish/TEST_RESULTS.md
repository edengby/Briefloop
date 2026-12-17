# Test results — pricing UI polish

**Run:** 2026-12-17 (local)

| Suite | Result |
|-------|--------|
| `tests/pricing-display-format.test.ts` | PASS (5) |
| `tests/pricing-comparison-table.test.ts` | PASS (5) |
| `tests/integration/pptx-export.test.ts` | PASS (1) |
| `npm run build` | PASS (see CI log in session) |

## Visual / E2E

| Check | Status | Notes |
|-------|--------|-------|
| Browser — all configured pricing slides | BLOCKED | Requires authenticated session + post-rebuild hard refresh; screenshots to be added to this folder. |
| 1280×800 / 1440×900 / 1920×1080 | BLOCKED | Pending scripted viewport captures. |
| LibreOffice / PowerPoint render of exported deck | BLOCKED | Export a deck after rebuild; drop PNGs here for acceptance. |
| Lovable, Replit, Bolt, v0 live slides | BLOCKED | Depends on latest briefing artifact on `127.0.0.1:3010`. |

## Regression scenarios (synthetic — unit-tested)

| Scenario | Automated |
|----------|-----------|
| Duplicate billing units | PASS (`pricing-display-format.test.ts`) |
| Zero baseline % | PASS |
| Increase / decrease / no change | PASS (`pricing-comparison-table.test.ts`) |
| PPTX generation | PASS (structure); visual BLOCKED |