# Environment freeze — final submission audit

**Audit date (UTC):** 2026-12-17  
**Auditor mode:** Independent, audit-only (no production code changes)

| Field | Value |
|-------|--------|
| **Branch** | `feature/firecrawl-openai-pipeline` |
| **Commit SHA** | `f93f7c76e4e84f6098e54b32fd20b125ac0ff9b7` |
| **Working tree** | **DIRTY** — see §Reproducibility |
| **App version** | `0.1.0` (`package.json`) |
| **DB schema** | Migration **6** (`006_continuous_monitoring.sql`) |
| **OS** | Windows 10.0.26300 (audit host) |
| **Timezone** | Asia/Jerusalem (workspace default in migration 004) |
| **Node** | 22.x (host) |
| **Firecrawl image** | `briefloop-firecrawl-local:0.1.1` |
| **OpenAI model (configured)** | `gpt-6-luna` per `.env.example` (live key present on host; **not logged**) |
| **Docker web (loop)** | `127.0.0.1:3010` — images rebuilt ~2026-12-17 |
| **Docker web (briefloop-src-qa)** | `127.0.0.1:3020` — used for live `verify:seven-slide` runs |
| **Worker startup (post SEC-001)** | `[briefloop:worker] ready` — no `[brightloop:kelp]` |

### Docker image IDs (loop project, sample)

| Service | Image ID (short) |
|---------|------------------|
| worker | `c9d021035268` |
| web | `2852af89edf1` |
| scheduler | `af077aaa00b3` |
| firecrawl | `63cf93d22b2a` |

## Reproducibility — submission blocker

```
## feature/firecrawl-openai-pipeline
 M docs/design/audit/after/live-seven-slide-download.pptx
?? {m.runMigrations()
```

- Modified PPTX after commit (live verify output).
- Stray untracked file `{m.runMigrations()` (accidental shell artifact).

**Isolated QA:** Audit used **existing** `briefloop-src-qa` volume (50 presentations in `verify:docker`), not `docker compose down -v` immediately before sign-off.

## Live run IDs (this audit, port 3020, commit `f93f7c7` image)

1. `07d84f84-5981-48c6-8054-28c391c482d6`
2. `28ecda8b-b33c-4d2e-ae63-4390a48d390c`
3. `c1bf5a70-5a46-4bf2-8a3e-eafac3eb7c3f`