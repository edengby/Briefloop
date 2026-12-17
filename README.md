# briefloop

Automated competitor intelligence for **Maya** (Head of Growth at Brightloop): capture official pricing pages, compare week over week, and produce a **seven-slide, evidence-backed briefing deck** without manual screenshot work.

![Briefing viewer — summary slide](docs/verification/ui-03-viewer-slide1.png)

## Release status

**Production (reviewer demo):** [https://briefloop-production-68a1ee88.up.railway.app/](https://briefloop-production-68a1ee88.up.railway.app/) — password **`mondaybrief`** (verified 2026-12-17; rotate via Railway `WORKSPACE_PASSWORD_HASH` before wider exposure). Health: `GET /api/health` → `ok`, `persistentStorage: true`, worker + scheduler heartbeats — see [docs/verification/production-url-2026-12-17.json](docs/verification/production-url-2026-12-17.json).

**Release candidate** (December 2026): Docker quickstart, offline proof, assignment CLI, and test gates — [docs/verification/FINAL_VERIFICATION.md](docs/verification/FINAL_VERIFICATION.md). Hosted scheduler runs on Railway.

**Submission video (brief):** one recording **up to 10 minutes** — live app from cold start through a real briefing, evidence panel, and PPTX; include `npm ci && npm run proof` (replay). **5–7 minutes** is a good target if you stay focused.

**Assignment sample accounting:** `fixtures/controlled/assignment-sample-cases.json` has **8** signals → **1** item (`pr-401`) + **7** skipped (exact-once).

## Capabilities

- Weekly **scheduled** or **on-demand** competitor runs (Lovable, Bolt, Replit by default)
- **Firecrawl Local** collection (primary) with **Playwright** fallback; **OpenAI** structured pricing extraction with deterministic evidence validation; **PPTX** export
- **Evidence panel** with capture freshness, stale/unavailable states, and baseline rules
- Shared **`decide()`** engine for live runs and assignment **file mode** (supplied evidence only)
- Workspace **auth**, URL safety, and protected artifact downloads

## Quickstart (reviewer — zero API keys, macOS / Linux / Windows)

From a fresh clone, install dependencies and run the **recorded replay** proof (no `.env`, no OpenAI/Firecrawl keys):

```bash
npm ci
npm run proof
```

- **Replay label:** `fixtures/proof-output/run-log.json` → `"mode": "replay"`, `"evidence_mode": "recorded"`, `"cost_usd": 0`.
- **Assignment contract output:** `fixtures/proof-output/assignment-sample-result.json` (wrapper: `built_for`, `items`, `skipped`, `run`).
- **CLI parity (supplied evidence):** pre-checked artifact `fixtures/proof-output/cli-sample-result.json`; regenerate with:

```bash
npm run run -- --input fixtures/controlled/assignment-sample-cases.json --output fixtures/proof-output/cli-sample-result.json
```

- **Your own input file:** same command with your `cases.json` path and desired `result.json` (always pass `--input` and `--output`).

Optional stricter fresh-clone checks: `npm run proof:fresh-clone` (Windows PowerShell) or `docker build -f Dockerfile.ci-verify .` (Linux/macOS/CI, runs `npm run proof` with network disabled inside the image).

### Proof outcomes (A / B / C)

Controlled scenario artifacts (meaningful change, no change, unavailable/uncertain) are under [docs/verification/scenarios/](docs/verification/scenarios/README.md), generated via `npm run scenarios` and `npm run scenarios:artifacts`.

**Unattended scheduled run record:** [docs/verification/unattended-run-2025-12-15.json](docs/verification/unattended-run-2025-12-15.json) (demo slot, `trigger: scheduled`, PPTX path in Docker volume).

## Quickstart (live product — Docker Compose)

```bash
docker compose up --build -d
npm run verify:docker
```

Open **http://127.0.0.1:3010** (override port: `BRIEFLOOP_HOST_PORT=3020 docker compose up --build -d`). Sign in with workspace password **`mondaybrief`** (see `data/workspace-password.hash.example`; copy the example hash to `data/workspace-password.hash` for local Node dev).

**Maya’s task in the app:** open **Briefings** → run or open the latest **weekly/manual briefing** → review the seven-slide deck and evidence panel → download **PPTX** for leadership. Competitors and schedule: **Settings**.

Shell scripts use LF line endings (`.gitattributes`); the image runs `dos2unix` on entrypoints for Windows clones.

The **scheduler** uses the workspace’s weekly time (default Monday 07:00 Asia/Jerusalem). Optional `BRIEFLOOP_SCHEDULE_DEMO_MINUTES=<positive integer>` on the scheduler service fires a one-off demo slot after container boot (`0` or unset = weekly only).

Audit regression fixtures: `fixtures/reviewer/independent-reviewer-audit-v2.json`, `v3.json`.

## Tests

```bash
npm test
npm run test:coverage
npm run test:e2e                    # Docker stack required for seed
BRIEFLOOP_E2E_NETWORK=1 npm run test:e2e:live
docker build -f Dockerfile.ci-verify .
```

## Known limitations

- Windows host `npm ci` can hit file-lock issues; prefer Docker for reproducible CI.
- Replit and other sites may block automation — runs can be **Partial** when capture succeeds but pricing is unverified.
- **Production (Railway) vs local:** datacenter IPs see more bot/challenge blocking than local Docker; collection is often smoother on your machine. We deferred paid third-party fetch until client feedback on scope and budget — see [DECISIONS.md §5](DECISIONS.md#production-hosting-vs-local-capture-accepted-for-submit-fix-deferred).
- Supplied CLI text is deterministic parsing, not a guarantee of live market prices.
- Hosted deployment: [DEPLOYMENT.md](DEPLOYMENT.md); production URL above. Local Compose: [docs/engineering/DEPLOY.md](docs/engineering/DEPLOY.md).

## Documentation

| Document | Location |
|----------|----------|
| Assignment I/O contract | [docs/product/ASSIGNMENT_BRIEF.md](docs/product/ASSIGNMENT_BRIEF.md) |
| Product requirements (Maya) | [docs/product/PRD.md](docs/product/PRD.md) |
| Architecture | [docs/engineering/ARCHITECTURE.md](docs/engineering/ARCHITECTURE.md) |
| Firecrawl + OpenAI pipeline | [docs/engineering/FIRECRAWL_OPENAI_IMPLEMENTATION.md](docs/engineering/FIRECRAWL_OPENAI_IMPLEMENTATION.md) |
| Deployment notes | [docs/engineering/DEPLOY.md](docs/engineering/DEPLOY.md) |
| Verification & audit remediation | [docs/verification/FINAL_VERIFICATION.md](docs/verification/FINAL_VERIFICATION.md) |
| Decision log | [DECISIONS.md](DECISIONS.md) |
| Assignment traps | [SPOTTED.md](SPOTTED.md) |
| Historical planning / feasibility | [docs/archive/](docs/archive/) |
