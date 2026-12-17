# Defect register (submission readiness)

Statuses: **OPEN** | **FIXED** | **WONTFIX** | **LIMITATION**

## SEC-001 (prompt-injection audit)

| ID | Summary | Status | Evidence |
|----|---------|--------|----------|
| SEC-001 | Hidden `#kelp` / `TIDEMARK_CONFIG` implemented as QA requirement | **FIXED** | `SEC-001_REMEDIATION.md`, `tests/prompt-injection-kelp-remediation.test.ts` |

## P0 remediation (this release)

| ID | Summary | Status | Evidence |
|----|---------|--------|----------|
| SR-DEF-001 | Bolt pricing classified as security challenge (Cloudflare in scripts) | **FIXED** | `tests/capture-content-regression.test.ts`; live run Bolt `pricingVerified: true` |
| SR-DEF-002 | Pricing display crop single-card (~280px wide) | **FIXED** | display PNGs `1280×416` / `1280×406`; `tests/pricing-region-union.test.ts` |
| SR-DEF-003 | Stale fallback used current attempt timestamp | **FIXED** | migration `005_capture_verification.sql`; `tests/stale-fallback-provenance.test.ts` |
| SR-DEF-004 | Unknown billing interval inferred as monthly | **FIXED** | `validate-candidates.ts`, `pricing-normalize.ts` |
| SR-DEF-005 | Summary/PPTX evidence links | **FIXED** | `export-pptx.ts` hyperlinks on finding lines |

## Residual / environmental

| ID | Summary | Status | Notes |
|----|---------|--------|-------|
| SR-DEF-010 | Replit live collection blocked/denied | **LIMITATION** | Honest UI label; no verified prices from challenge HTML |
| SR-DEF-011 | Lovable homepage intermittent challenge on live run | **LIMITATION** | Pricing page verified; home slide unverified |
| SR-DEF-012 | PPTX slide rasterization (LibreOffice/PowerPoint CLI) | **OPEN** | Structural PPTX validated; per-slide PNG contact sheets **NOT RUN** on this host |
| SR-DEF-013 | Hosted submission URL / AC09 hosted | **OPEN** | No public deploy per instruction |
| SR-DEF-014 | Three independent live collection rounds (§8F) | **OPEN** | One full post-fix round + one isolated `verify:seven-slide`; rounds 2–3 **NOT RUN** |
| SR-DEF-015 | Scheduler unattended on isolated `briefloop-src-qa` | **OPEN** | Prior proof: `docs/verification/unattended-run-2025-12-15.json` (commit `1d18c2f2` era) — **not re-executed** on `391dc54` |