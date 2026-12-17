# Release verdict — final sign-off attempt

**Verdict: NO-GO**

**Date:** 2026-12-17  
**Branch:** `feature/firecrawl-openai-pipeline` (pre-freeze commit on working tree)

## Gates

| Gate | Status | Notes |
|------|--------|-------|
| P0-001 Pricing crop regions | **PASS** (code + regression) | Root cause fixed; archived fixtures + live audit artifacts re-cropped. Live PPTX re-export on RC still required in Docker QA stack. |
| P0-002 Promotion pipeline trace | **PARTIAL PASS** | Archived OpenAI promos verify; DB upsert unit-tested. End-to-end UI / weekly deck inclusion not re-run on RC. |
| P0-003 Promotion-week scenario | **NOT RUN** | Mandatory Mon→Mon controlled scenario not executed on production pipeline in this session. |
| P0-004 Scheduler-triggered runs | **NOT RUN** | No new 07:00 / 19:00 or weekly scheduler acceptance on isolated RC volume. |
| P1-001 E2E | **NOT VERIFIED** | Locator fixes applied; full Playwright suite not executed against Compose in this session. |
| P1-002 Visual acceptance | **NOT COMPLETE** | No new 1440×900 / 1280×800 matrix or LibreOffice slide PNG export in this package. |
| P1-003 Security / reliability matrix | **PARTIAL** | Prompt-injection price cross-check + archived promo tests added; outage/restart matrix not executed. |
| P1-004 Freeze / fresh install | **NOT COMPLETE** | Intended code remediations on working tree; no clean-clone QA Compose run recorded here. |
| Replit honest unavailable | **UNCHANGED** | Access-denied behavior retained. |

## Summary

Pricing display crops incorrectly targeted FAQ/cookie regions because Firecrawl collection used **DOM-index → Y-fraction** cropping (`dom_fraction`), which does not match layout Y on full-page screenshots. Remediation uses **rendered-text banding** (FAQ-bounded) and **Playwright layout union** with FAQ/cookie exclusion, semantic validation, and labeled full-page fallback.

Remaining blockers are **operational evidence**: promotion-week scenario, real scheduler firings, full E2E pass, visual/PPTX sign-off, and reproducible fresh-install QA.