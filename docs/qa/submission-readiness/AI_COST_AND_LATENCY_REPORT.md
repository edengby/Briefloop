# AI cost and latency report

Model from `.env`: `OPENAI_PRICING_MODEL=gpt-6-luna` (not committed).

## Fixture replay (2026-12-17, commit `391dc54`)

| Target | durationMs | inputTokens | outputTokens | extractionStatus | validation retries |
|--------|------------|-------------|--------------|------------------|--------------------|
| Lovable archived HTML | 5729 | 13726 | 776 | ok | 0 (logged in artifacts) |
| Bolt archived HTML | 4618 | 12689 | 737 | ok | 0 |

Estimated dollar cost: **not computed** (model-specific pricing not pinned in repo). Token counts recorded in `artifacts/extraction-replay/*/openai-output.json` metadata.

## Live run `befc3450-…`

Per-competitor extraction occurred inside worker; aggregate tokens not exported to submission package. Latency dominated by collection (~27s total for isolated verify run).

## Policy

- Structured JSON schema strict mode  
- Challenge / unverified pages → no verified pricing rows  
- Invalid structured output → validation failure, no silent PASS  