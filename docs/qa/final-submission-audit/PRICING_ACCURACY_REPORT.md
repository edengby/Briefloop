# Pricing accuracy report

Ground truth: exported HTML/PNG for run `07d84f84` under `artifacts/live-run-07d84f84/`.

## Lovable pricing (verified)

| Plan | Extracted | Assessment |
|------|-----------|------------|
| Pro | $25/month | **PASS** — matches evidence snippet |
| Business | $50/month | **PASS** |

No spurious "Teams" plan on this run. Yearly amounts not invented (coverage gap noted on slide).

## Bolt pricing (verified)

| Plan | Extracted | Assessment |
|------|-----------|------------|
| Free | $0/month | **PASS** |
| Pro | $25/month billed monthly | **PASS** |
| Teams | $30/month per paid seat | **PASS** — per_seat basis |

## Replit

**No verified prices** — blocked page; **PASS** honest handling (no numbers).

## Prior defect retest

| Defect | Result |
|--------|--------|
| Unknown → monthly default | **NOT RETESTED** field-by-field this audit (covered by unit tests at commit) |
| Challenge page extraction | **PASS** (Replit — no verified rows) |
| Stale mis-timestamp | **NOT RETESTED** live |

**False positive verified numerics in tested live run:** **0** observed.