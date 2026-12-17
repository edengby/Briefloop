# Real website collection report

**Environment:** Docker Linux stack, Firecrawl Local 0.1.1, Chromium 156.0.8078.149  
**Run:** `7d1985dc-409d-435e-9940-5a66137d5686`  
**Trigger:** Manual (`verify:seven-slide` after stack rebuild)

## Per-page matrix

| Competitor | Page | HTTP/collect status | Content classification (UI labels) | Screenshot | HTML | Verified marketing/pricing content? |
|------------|------|---------------------|--------------------------------------|------------|------|-------------------------------------|
| Lovable | home | ok | **Security challenge** | viewport PNG | yes | **No** |
| Lovable | pricing | ok | **Competitor pricing** | full + display PNG | yes | **Yes** |
| Replit | home | ok | **Access denied / blocked** | viewport PNG | yes | **No** |
| Replit | pricing | ok | **Blocked** (labeled) | full PNG only* | yes | **No** |
| Bolt | home | ok | **Security challenge** | viewport PNG | yes | **No** |
| Bolt | pricing | ok | **Security challenge** | full + display PNG | yes | **No** |

\*Replit `pricing-display.png` not produced in artifact tree (region/crop limitation — `RA-DEF-008`).

## Rates

| Scope | Success (verified content) |
|-------|----------------------------|
| Per page (6) | 1/6 = **17%** |
| Per competitor (any verified pricing) | 1/3 = **33%** |
| Pricing pages only | 1/3 = **33%** |

## Timings (wall clock)

- Full manual run completion ~**24s** (orchestration; includes parallel Firecrawl + OpenAI on Lovable pricing)
- Per-capture timestamps in `slide-model.json` (~3–4s between competitors)

## URL hygiene

- Lovable homepage `sourceUrl` contained Cloudflare challenge token in raw capture; **`presentationSourceUrl` sanitized** to `https://lovable.dev/` in deck model — **PASS** (P0 URL fix behavior observed on home slide).

## Reliability note

Single collection window on audit network. No second-window repeat in this audit (**NOT_RUN**). Historical firecrawl-eval experiment (docs/experiments) showed higher success from host `firecrawl-local` — environment-dependent.

## Honest partial behavior

Run status **partial**; summary `partialWarning` and `coverageGaps` list blocked competitors — **PASS** (does not claim full weekly coverage).