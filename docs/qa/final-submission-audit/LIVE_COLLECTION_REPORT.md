# Live collection report

**Commit:** `f93f7c7`  
**Stack:** `briefloop-src-qa` @ `3020`  
**Rounds:** 3 (`verify:seven-slide`)

## Run `07d84f84` (detailed artifacts exported)

| URL | Retrieval | Content | Pricing verified |
|-----|-----------|---------|------------------|
| Lovable / | Screenshot | Challenge — **failed** | — |
| Lovable /pricing | OK | competitor | **2 plans** ($25 Pro, $50 Business monthly) |
| Replit / | OK | Blocked label | — |
| Replit /pricing | OK | Blocked label | **failed** |
| Bolt / | OK | marketing | — |
| Bolt /pricing | OK | competitor | **3 plans** (Free, Pro, Teams per-seat) |

**Bolt regression (false Cloudflare challenge):** **PASS** — Bolt pricing classified and verified.

**Display crop dimensions:** Lovable `1280×416`, Bolt `1280×406` (full pages preserved).

## Runs `28ecda8b`, `c1bf5a70`

Executed; artifacts in Docker volume only (not fully exported). Same pipeline; per-round metrics **NOT RUN** (script does not emit COLLECTION_REPORT JSON).

## Rates (round 1 illustrative)

| Metric | Value |
|--------|-------|
| HTTP/screenshot retrieval (6 URLs) | 6/6 |
| Verified competitor content | ~3–4/6 (home varies) |
| Verified pricing (3 competitors) | **2/3** |