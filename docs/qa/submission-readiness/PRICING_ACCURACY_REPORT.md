# Pricing accuracy report

**Principle:** No link, no number.

## Post-fix live run `befc3450-6f68-4715-bdc9-eb9c7f493c6d`

| Competitor | Page | Classification / status | Verified plans | Display crop |
|------------|------|-------------------------|----------------|--------------|
| Lovable | pricing | ok, `pricingVerified: true` | Pro $25/mo, Business $50/mo (monthly tab only) | 1280×416 |
| Lovable | home | challenge / failed | — | — |
| Bolt | pricing | ok, `pricingVerified: true` | Free $0, Pro $25/mo, Teams $30/seat/mo | 1280×406 |
| Bolt | home | ok (marketing) | — | — |
| Replit | home + pricing | blocked / failed | 0 | full 1280×1021 only |

Limitations recorded on summary slide (yearly prices not in capture, Enterprise non-numeric) — **PASS** honest degradation.

## Archived HTML replay (fixture → OpenAI → validation)

| Fixture | Model | Latency | Tokens (in/out) | Rows | Manual spot-check |
|---------|-------|---------|-----------------|---------|-------------------|
| `fixtures/regression/lovable-pricing-genuine.html` | gpt-6-luna | ~5.7s | 13726 / 776 | 4 | Free/Pro/Business amounts match visible HTML; annual not invented |
| `fixtures/regression/bolt-pricing-genuine.html` | gpt-6-luna | ~4.6s | 12689 / 737 | 4 | Free/Pro/Teams match evidence snippets in live slide model |

Artifacts: `artifacts/extraction-replay/{lovable,bolt}/` (sanitized `openai-input.txt` / `openai-output.json`).

## Prior audit regression (pre-fix)

Run `7d1985dc-…`: Bolt pricing misclassified → **0 verified Bolt plans**. **FAIL** (superseded by fix).

## Verdict

| Area | Result |
|------|--------|
| False challenge on genuine Bolt pricing | **PASS** |
| Crop substantiates verified rows | **PASS** (Lovable + Bolt) |
| No invented yearly / enterprise numerics | **PASS** |
| Full 6/6 URLs verified live | **FAIL** (Replit + Lovable home) |