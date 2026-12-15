# Briefloop (Brightloop workspace)

**From market changes to meeting-ready decks.**  
Automated competitor intelligence for Maya (Head of Growth) — evidence-backed captures and weekly-ready presentations.

## Status

**Local release candidate** — audit remediation verified in `FINAL_VERIFICATION.md` (Docker quickstart, CLI, tests). Public deployment and demo video are **not** included in this repo state.

## Documentation

| Document | Purpose |
|----------|---------|
| [PRD.md](PRD.md) | Product scope and acceptance criteria |
| [FINAL_VERIFICATION.md](FINAL_VERIFICATION.md) | Release gate evidence and audit resolution |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Technical design |
| [TASKS.md](TASKS.md) | Implementation order |
| [DECISIONS.md](DECISIONS.md) | Decision log |
| [SPOTTED.md](SPOTTED.md) | Assignment traps and mitigations |
| [ASSIGNMENT_BRIEF.md](ASSIGNMENT_BRIEF.md) | Base44 I/O contract |

## Quickstart (Docker Compose — primary)

```bash
docker compose up --build -d
npm run verify:docker   # http://127.0.0.1:3010 — workspace password: mondaybrief
```

Shell scripts use **LF** line endings (see `.gitattributes`). The Docker image also normalizes `scripts/*.sh` at build time so Windows checkouts work.

Optional port: `BRIEFLOOP_HOST_PORT=3020 docker compose up --build -d`

## Reviewer CLI (assignment file mode)

Same `decide()` engine as the live product. **Supplied** evidence only — outputs are labelled `evidence_mode: "supplied"` and are not live web verification.

```bash
npm run proof
npm run run -- --input fixtures/controlled/assignment-sample-cases.json --output result.json
```

Independent audit regression fixtures:

```bash
npm run run -- --input fixtures/reviewer/independent-reviewer-audit-v2.json --output /tmp/v2-result.json
npm run run -- --input fixtures/reviewer/independent-reviewer-audit-v3.json --output /tmp/v3-result.json
```

**Windows PowerShell:** always pass `--input` and `--output` flags (do not rely on bare positional args).

**Fallback (all platforms):**

```bash
npx tsx src/cli/run.ts --input cases.json --output result.json
```

Malformed JSON or schema errors exit with code **2** and a short message on stderr (no secrets logged; `demo_key` is stripped from diagnostic logs).

## Evidence modes

| Mode | Meaning |
|------|---------|
| `supplied` | Assignment CLI / uploaded `cases.json` text (official-source pricing signals only) |
| `live` | Playwright capture + DOM extraction in the worker |
| `recorded` | Zero-key replay from fixtures (`npm run proof`) |
| `controlled` | Labelled scenario artifacts (not live market events) |

Live weekly baselines exclude demo slots, replay runs, and `e2e:true` frozen configs.

## Verification (maintainers)

```bash
docker build -f Dockerfile.ci-verify .
npm test && npm run test:coverage && npm run proof
npm run test:e2e              # requires healthy docker compose for E2E seed
BRIEFLOOP_E2E_NETWORK=1 npm run test:e2e:live
npx tsx scripts/verify-normal-schedule.ts
```

## Local Node dev (optional)

```bash
npm ci
cp .env.example .env
cp data/workspace-password.hash.example data/workspace-password.hash
npm run db:migrate
npm run worker
npm run build && npx next start -p 3005
```

**Sample input:** `fixtures/controlled/assignment-sample-cases.json` (brief v4).