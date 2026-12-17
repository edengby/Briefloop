# Scheduler verification (P0-004)

**NOT EXECUTED** on release-candidate stack in this session.

Existing unit/integration coverage (unchanged):

- `tests/monitoring-schedule-calc.test.ts` — 07:00 / 19:00 slot keys
- `tests/integration/scheduler-idempotency.test.ts`
- `scripts/verify-normal-schedule.ts` (documented prior verification)

Acceptance requires **scheduler container** firing monitoring and weekly jobs with controlled clock — not manual `verify-seven-slide`.