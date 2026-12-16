# Full Docker self-host (`v2.11.162`) — evaluation notes

Vendor clone: `vendor/firecrawl` (tag `v2.11.162`).

## Complexity (measured vs Local)

| Dimension | Firecrawl Local v0.1.1 | Docker Compose `v2.11.162` |
| --- | --- | --- |
| Install | `cargo install firecrawl-local` + Chrome | Clone repo, `.env`, `docker compose up --build` |
| Services | Single process on `127.0.0.1:3002` | API, workers, Redis, RabbitMQ, NuQ Postgres, Playwright microservice, optional FDB |
| Port conflict | Shares `:3002` with Local | Same default host port |
| Cloud | `FIRECRAWL_CLOUD=off` | No cloud API key in baseline `.env` |
| Screenshots | Supported with local Chrome (this experiment: 18/18) | **Not supported in default stack** per [self-host feature table](https://docs.firecrawl.dev/contributing/self-host); requires separate Fire-engine |

## Briefloop fit

Full Docker was **not** started in this experiment window (build/ops cost vs Local already satisfying scrape + markdown + screenshot). For Briefloop deck evidence, **Firecrawl Local is the simpler self-hosted option** unless you operate Fire-engine inside Docker.

Reproduce Docker path:

```powershell
cd docs/experiments/firecrawl-eval/vendor/firecrawl
copy ..\..\deploy\docker-compose.env.example .env
docker compose up --build -d
curl.exe http://127.0.0.1:3002/health/readiness
```

Stop Local `serve` before starting Compose.