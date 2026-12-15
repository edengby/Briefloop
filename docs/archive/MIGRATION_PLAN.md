# Briefloop — Migration Plan (approved)

**Status:** In execution · 15 December 2026  
**Philosophy:** Five-day take-home — small, complete, deployed product. No overengineering.

## Principles

- Single deployable app at repo root; **`docs/archive/feasibility/` is read-only archive** — production never imports from it.
- **Vertical slices:** usable app early (one competitor E2E before scaling to three).
- **SQLite from day one** — no interim JSON-only persistence.
- **One shared DOM extractor** + small per-site adapters (Lovable, Replit, Bolt).
- **No runtime LLM** in MVP.
- **Confidence** = deterministic mapping from evidence tier to numeric score (see ARCHITECTURE §5); not a statistical “probability correct” and not arbitrary constants unrelated to evidence.
- **Auth + URL/SSRF checks** before public exposure.
- **Official `cases.json`:** obtain as early as possible; until then provisional schemas with explicit labels — no false compliance claims.

## Feasibility reuse summary

| Area | Action |
|------|--------|
| Playwright browser, screenshots | Adapt → `src/collectors/live/` |
| DOM extraction | Adapt → `src/core/extract/` + site hooks |
| Evidence | **Rewrite** — plan-scoped validation |
| Diff/compare | Extend → baseline + comparability |
| Decision engine | **Rewrite** — pipeline + file/live/replay adapters |
| Replay | Adapt → `fixtures/recorded/` |
| PPTX | Adapt → shared `slideModel` |
| LLM | **Do not migrate** |

Known defects to fix in Milestone 3: Lovable Pro/$50 mis-association, Bolt Business false price ([feasibility/results/experiment-c-validation.csv](feasibility/results/experiment-c-validation.csv) under `docs/archive/`).

## Target layout

```
app/          components/     src/core/       src/collectors/
src/presentation/   src/storage/   src/worker/   src/cli/
fixtures/     tests/          docs/archive/   Dockerfile
```

## Milestones

1. **Foundation** — Next.js, SQLite, artifacts, auth, Docker/Chromium, shell UI.
2. **First vertical slice** — one competitor: collect → deck → history → viewer → PPTX.
3. **Reliable intelligence** — three competitors, evidence, compare, stale/failure.
4. **Scheduled automation** — weekly scheduler, unattended proof, baseline rules (basic **worker queue** is Milestone 2).
5. **Product + assignment** — Linear UI polish, CLI, proof, tests, submission docs.

## Blockers

- Official **cases.json** not in repo — contract validation provisional until obtained.
- Replit Cloudflare — expect partial runs; stale fallback required.

## Progress

Tracked in [TASKS.md](TASKS.md) (this archive folder). Update [DECISIONS.md](DECISIONS.md) and [SPOTTED.md](SPOTTED.md) with observed evidence only.