# Briefloop (Brightloop workspace)

**From market changes to meeting-ready decks.**  
Automated competitor intelligence for Maya (Head of Growth) — evidence-backed captures and weekly-ready presentations.

## Documentation

| Document | Purpose |
|----------|---------|
| [PRD.md](PRD.md) | Product scope and acceptance criteria |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Technical design |
| **[TASKS.md](TASKS.md)** | **Implementation order and progress (source of truth)** |
| [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) | High-level five-day narrative (defers to TASKS) |
| [MIGRATION_PLAN.md](MIGRATION_PLAN.md) | Feasibility → product migration notes |
| [DECISIONS.md](DECISIONS.md) | Decision log |
| [SPOTTED.md](SPOTTED.md) | Assignment traps and mitigations |
| [ASSIGNMENT_BRIEF.md](ASSIGNMENT_BRIEF.md) | Base44 assignment I/O contract |

Historical feasibility experiments: [feasibility/README.md](feasibility/README.md) (not imported by the app).

## Quickstart (Docker Compose — primary)

```bash
docker compose up --build -d
npm run verify:docker   # default http://127.0.0.1:3010 — demo password: mondaybrief
```

Optional local Node dev (not required when using Compose):

```bash
npm ci
cp .env.example .env
cp data/workspace-password.hash.example data/workspace-password.hash
npm run db:migrate
npm run worker
npx next dev --turbopack -p 3005
```

Reviewer CLI (Milestone 5):

```bash
npm run proof
npm run run -- --input fixtures/controlled/assignment-sample-cases.json --output result.json
```

## Status

**Milestone 3 in progress** — see [TASKS.md](TASKS.md). Bolt vertical slice verified: [docs/verification/VERTICAL_SLICE_REPORT.md](docs/verification/VERTICAL_SLICE_REPORT.md).

**Sample input:** `fixtures/controlled/assignment-sample-cases.json` (brief v4).