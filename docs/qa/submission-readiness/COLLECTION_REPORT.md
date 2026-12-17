# Collection report

## Architecture (frozen)

1. **Firecrawl Local** primary scrape + screenshot metadata  
2. **Playwright** live fallback for rendering / union pricing clip  
3. **Visible-text content classification** (`capture-content.ts`)  
4. **OpenAI structured extraction** + deterministic validation  

No new paid proxy providers in this phase.

## Post-fix live collection (1 round)

**Run:** `befc3450-6f68-4715-bdc9-eb9c7f493c6d`  
**Stack:** default `loop` compose, port 3010  

| URL | Collector | HTTP / capture | `content_class` outcome | Pricing extraction |
|-----|-----------|----------------|-------------------------|-------------------|
| lovable.dev/ | firecrawl + playwright | screenshot ok | challenge (home) | n/a |
| lovable.dev/pricing | firecrawl + playwright | ok | competitor_content | verified (2 plans) |
| replit.com/ | firecrawl + playwright | ok | blocked | n/a |
| replit.com/pricing | firecrawl + playwright | ok | blocked | failed |
| bolt.new/ | firecrawl + playwright | ok | competitor_content | n/a |
| bolt.new/pricing | firecrawl + playwright | ok | competitor_content | verified (3 plans) |

**Successful retrieval rate (any screenshot):** 6/6  
**Verified competitor content rate:** 3/6 pages  
**Verified pricing URLs:** 2/3 competitors  

## Isolated RC round

**Run:** `74b99ab2-123d-400a-9d38-661ed03e6684` on `briefloop-src-qa:3020` — seven slides generated; details in worker volume (not fully exported).

## §8F three rounds

**NOT RUN** — only one documented post-fix round + isolated verify run. Listed as gap in `DEFECT_REGISTER.md` SR-DEF-014.