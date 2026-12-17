# Promotion lifecycle (P0-002 / P0-003)

## P0-002 — Archived candidate trace (COMPLETE in tests)

| Source | Promotion | Validation | Persistence test |
|--------|-----------|------------|------------------|
| Lovable audit OpenAI JSON | “2 months free” (annual) | PASS | `upsertPromotionEvent` in-memory DB |
| Lovable audit OpenAI JSON | Student discount (up to 50%) | PASS | same |
| Bolt audit OpenAI JSON | Save up to 28% yearly | PASS (primary clause) | — |

Standing vs eligibility: student offer retains eligibility text; no expiration invented when field null.

## P0-003 — Promotion-week scenario

**NOT EXECUTED** in this sign-off session.

Required Mon→Mon controlled fixtures with simulated time, scheduler/worker logs, historical snapshots, and following Monday deck — pending RC Docker run.