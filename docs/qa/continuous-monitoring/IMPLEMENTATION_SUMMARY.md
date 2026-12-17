# Continuous monitoring — implementation summary

**Branch:** `feature/firecrawl-openai-pipeline` (post-merge pending)  
**Migration:** `006_continuous_monitoring.sql`

## Delivered

| Area | Implementation |
|------|------------------|
| Twice-daily scheduling | `maybeEnqueueMonitoringRun` in `scheduler.ts`; slots 07:00 / 19:00 workspace TZ |
| Monitoring worker | `process-monitoring-run.ts` — pricing pages only, no deck |
| Persistence | `pricing_snapshots`, `market_events`, `monitoring_executions`, `monitoring_run_metrics` |
| OpenAI schema | `promotions[]` on extraction response + `validate-promotions.ts` |
| Lifecycle | `market-events.ts` — fingerprint dedupe, no-longer-observed, price deltas vs snapshot |
| Cost skip | `pricingContentHash` reuse when hash matches prior verified snapshot |
| Settings UI | Pricing monitoring section in `SettingsForm.tsx` |
| Market activity UI | `/market-activity` + `GET /api/market-events` |
| Weekly deck | `marketActivityThisWeek` on summary slide + PPTX hyperlinks |
| Tests | `monitoring-schedule-calc.test.ts`, `market-events-lifecycle.test.ts`; **177** Vitest total |

## Not completed in this pass

- Full **24-scenario** fixture suite with simulated week clock (partial coverage via lifecycle tests only)
- Dedicated promotion **banner crop** artifact path (full + display screenshots retained; banner-specific crop TODO)
- Visual screenshots at 1440×900 / 1280×800 (**NOT RUN**)
- Live twice-daily unattended proof on production compose (**NOT RUN**)
- PPTX slide rasterization (**BLOCKED** on host)