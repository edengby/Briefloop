# Brightloop Feasibility (Monday Brief)

Disposable TypeScript workspace for experiments A–J against live competitor websites.

## Setup

From repository root:

```bash
cd docs/archive/feasibility
npm ci
npx playwright install chromium
```

Optional (Experiment C LLM comparison):

```bash
set OPENAI_API_KEY=your_key
set OPENAI_MODEL=gpt-4o-mini
```

## Commands

| Command | Description |
|---------|-------------|
| `npm run feasibility` | Run all experiments A–J, tests, generate report |
| `npm run exp:a` … `npm run exp:j` | Individual experiments |
| `npm run collect:live -- --competitors=lovable,replit,bolt` | Live Playwright collection + replay recording |
| `npm run process:replay -- --run=<runId>` | Reprocess recorded run without network/API keys |
| `npm test` | Experiments G/I unit tests |
| `npm run report` | Regenerate `FEASIBILITY_REPORT.md` from `results/` |

## Outputs

- **Report:** [FEASIBILITY_REPORT.md](./FEASIBILITY_REPORT.md)
- **Results:** [results/](./results/)
- **Artifacts:** [artifacts/](./artifacts/)

## Structure notes

- Controlled fixtures: `tests/controlled/`, `tests/decisions/sample-signals.json` (provisional, not official Base44 sample).
- Replay recordings: `artifacts/replay/<runId>/`
- CI example (not enabled): `.github/workflows/weekly-brief.yml.example`

## Environment

| Variable | Purpose |
|----------|---------|
| `FEASIBILITY_MODE` | `live` (default) or `replay` |
| `OPENAI_API_KEY` | Optional LLM extraction in Experiment C |
| `OPENAI_MODEL` | Default `gpt-4o-mini` |