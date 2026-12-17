# Briefloop — Architecture

**Status:** Proposed implementation design; not a claim of deployment or passing tests.  
**Principle:** One deterministic pipeline, one deployable application, minimum operational surface.

## 1. Stack and deployment

| Layer | Proposed choice | Rationale |
| --- | --- | --- |
| UI + HTTP API | Next.js, React, TypeScript, Tailwind, shadcn/ui | Familiar stack; single workspace with slide viewer. |
| Collection | **Firecrawl Local** (primary, `FIRECRAWL_CLOUD=off`, internal Docker network); **Playwright** fallback; URL safety unchanged | Rendered sources + screenshots; no CAPTCHA bypass. |
| Pricing extraction | **OpenAI Responses/structured JSON** on sanitized capture only; **DOM parser fallback** after validation failure | Approved revision: model proposes candidates, not truth. |
| Validation | Zod + deterministic evidence gates (block text, plan boundary, billing basis, blocked pages) | Only verified rows enter comparison. |
| Deck | PptxGenJS; HTML slide renderer | Shared slide view model; PPTX with editable text and image evidence. |
| Persistence | SQLite (WAL, migrations) + filesystem artifact store on a durable volume | One workspace and low write volume; no external DB/storage setup. |
| Background | Dedicated worker loop with durable SQLite queue and scheduler | Jobs survive requests and browser disconnects. No in-memory-only schedule. |
| Hosting | Single always-on Docker deployment on a VM/container host with persistent volume; Railway or Render candidate | Chromium and long-running worker; avoid short-lived serverless execution. |
| Tests | Vitest + Playwright E2E | Pure unit tests, integration replay and UI smoke tests. |

Hosting platform, browser dependencies, volume permissions and backup support must be validated early. Start with one replica, one worker, bounded concurrency and no scaling assumption. Use a process supervisor or separate processes on the same durable host; worker and web restart independently. SQLite is not suitable for sharing a disk across independent remote instances. If the chosen platform cannot safely support the layout, use Postgres + durable object storage, not ephemeral disks.

## 2. Logical components

```mermaid
flowchart TD
  UI[Next.js workspace] --> API[Authenticated API]
  API --> DB[(SQLite + job queue)]
  S[Timezone-aware scheduler] --> DB
  DB --> W[Worker / run orchestration]
  W --> FC[Firecrawl Local / Playwright]
  W --> REC[Recorded-response collector]
  FC --> CAP[Capture artifacts]
  REC --> CAP
  CAP --> AI[OpenAI pricing candidates]
  AI --> VAL[Deterministic validation]
  VAL --> N[Evidence normalization]
  N --> E[Shared decision engine]
  CLI[JSON CLI / supplied signals] --> N
  E --> R[Result JSON]
  E --> M[Slide view model]
  M --> P[PPTX exporter]
  M --> V[HTML viewer]
  W --> A[(Durable artifacts / run log)]
  P --> A
  V --> UI
```

The CLI does not recreate the UI or fetch every public page by default; the file replaces the web as the input source. Both sources enter the same trust, evidence, comparability, classification, action and accounting policies. No case-ID lookup and no hidden alternate decision engine.

## 3. Domain and persistence model

| Entity | Key fields |
| --- | --- |
| Workspace settings | timezone, schedule weekday/time, enabled, schedule revision; optional notifications config only if implemented. |
| Competitor | UUID, name, homepage URL, pricing URL, source revision, active flag. |
| Scheduled slot | UUID, series/week identity, due time UTC, intended local time, schedule revision, linked run ID, status; unique idempotency key. |
| Run | UUID, trigger manual/scheduled/proof, mode live/replay/controlled, queued/start/end timestamps, heartbeat/lease, status, baseline slot/run, frozen competitor/settings snapshot, costs, errors, result and deck artifact references. |
| Capture | UUID, run, competitor, kind home/pricing, requested/final URL, timestamp, status, HTTP/render metadata, screenshot and HTML hashes/paths, source revision, safe failure code. |
| Pricing observation | capture ID, stable plan key, raw plan text, normalized currency/amount/interval/quantity/billing basis, region/tier, limits and units, evidence locator/snippet, field validation state, inventory completeness. |
| Finding | run ID, type, source IDs, prior/current evidence IDs, confidence category/value, delta if comparable, action, why. |
| Presentation | UUID/run ID, created time, manual/scheduled, title, slide model path, PPTX path, soft deletion timestamp for manual only. |
| Run event | run ID, timestamp, stage, competitor/source, severity, safe message, duration, cost metadata. |

Artifacts: content-addressed or per-run immutable filenames, manifests with SHA-256, relative paths, MIME types; no public writable directory. Commit sanitized real replay recordings under `fixtures/recorded/`; retain provenance and capture dates. Keep raw runtime data, secrets, user configs and generated caches out of git. Store deck evidence even when a manual deck is deleted if referenced by any retained deck; MVP may keep all artifacts and soft-delete presentation rows. Monitor disk usage; no indefinite operational guarantee without backup/retention policy.

## 4. Pipeline

1. Queue a job with frozen competitor/settings snapshot and deterministic baseline selection; persist it before acknowledging the API. Scheduler and manual endpoint use the same orchestration.
2. Collect homepage and pricing page independently. Browser uses bounded timeout, viewport/locale/currency policy, safe cookie handling and stable wait conditions. Capture original screenshot and rendered HTML/DOM evidence. Record actual effective URL and time. Do not bypass CAPTCHA or access controls.
3. Extract pricing via OpenAI structured output on sanitized HTML/markdown and evidence blocks (single bounded request per pricing page when possible), or DOM fallback when AI is off or fails validation gates. The model returns candidates only; deterministic checks require matching plan, price, billing basis and evidence block in the same capture. If structure is ambiguous, reject. OCR is deferred.
4. Normalize plan context and validate required fields. Parse monetary values with decimal/minor-unit arithmetic, not unrounded floating-point comparisons; preserve raw text, distinguish zero/free from absent, contact sales, promotional and variable prices. Compare usage only with matching units and definitions. Check field-level evidence in the same plan region; require complete inventory evidence for additions/removals. Mark unrecognized variants unknown.
5. Select previous scheduled slot; if its comparable observation is missing, mark unknown. Manual runs use latest prior scheduled slot, never a manual baseline. Capture failure uses last verified screenshot as stale display only; do not run comparisons on stale evidence.
6. Shared engine classifies verified changes, no relevant change, unknown or out-of-scope signals; maps to fixed action templates. For comparable old nonzero price, delta = `(new - old) / old * 100`. For zero baseline show absolute values without percentage; do not compare different currencies/terms as a price change.
7. Produce a result object, complete evidence manifest and slide view model. Use 16:9 fixed layouts, summary and two capture slides per competitor; keep links readable/clickable, screenshot aspect ratio preserved, preview full image via evidence dialog. Use same model for HTML/PPTX, test consistency. For summary overflow show counts and explicit link to full evidence; avoid clipped content.
8. Write artifacts atomically, verify download opens, persist completion state and destination. On terminal failure keep earlier decks intact; partial is usable with warnings. Report costs and errors even when no findings. If no paid API used, API cost may be $0; disclose hosting/compute cost separately or as an explicit estimate with methodology, not invented zero total cost.

## 5. Shared decision contract and reviewer CLI

Target commands (implement and verify before publishing README):

```bash
npm ci
npm run proof
npm run run -- --input cases.json --output result.json
```

`proof` must be a single command after documented setup, using committed recordings and no secrets or live network at execution time. It exercises the engine and produces result, deck and run log with an explicit replay label. Browser installation may be documented as setup if required; replay should not need browser network access. File mode supports unseen JSON, not just the sample. Optional live/controlled CLI flags are explicit; never substitute fixture data in normal live UI.

Input schema in the brief includes week, timezone, brand (name/voice/banned_words), config, sources, signals, quality_metric_hint, nice_to_have and output hints. `signals` include `id`, `type`, `competitor`, source/text/timestamps for pricing and launches, and ad-specific fields. Allow additional fields without giving them execution authority. Validate IDs unique/nonempty, shape and size; reject malformed JSON/duplicate IDs with a clear error and nonzero exit rather than silently losing them. Preserve unknown valid signal types in skipped. Do not interpret `config.demo_key` as a real credential.

### Source adaptation and policy

- Live adapter produces structured pricing facts with immutable captures as evidence; comparable pairs become signals for the same engine. Generate stable internal signal IDs, preserve provenance and map every signal to a decision.
- File adapter treats input as supplied test evidence, not a live verified web capture. For official-source assertions, parse bounded, explicit statements such as one plan with current and prior price under the same currency/interval. Source classification uses parsed exact host and path rules; no substring matching. For bare URLs normalize to HTTPS, recognize configured official pricing pages and known official host aliases only; do not trust sponsored posts, lookalike domains or self-declared authority. The source claim in the test file is not proof of actual publication; label `evidence_mode: supplied` and avoid claiming browser verification. A provided timestamp and explicit comparison may establish a supplied comparison basis, not a captured historical screenshot. Unknown/ambiguous statements are skipped with concrete reasons. No network fetch is required to reinterpret the made-up sample as real market news.
- Recorded-response adapter passes saved HTML/metadata through the same extraction and engine. Missing recording → unknown/error, no fabricated success. Controlled fixtures have explicit mode labels and are separate from real recordings.
- Out-of-scope `ad` and `launch` skipped. No-change signals skipped with reason, not emitted as new items. Group corroborating duplicate signals for one finding where possible; each input ID belongs to exactly one emitted item or skipped record. Contradictions are unresolved, not silently selected.
- **Confidence (implementation):** Deterministic **evidence-tier → numeric score** mapping in code (`src/core/confidence.ts`), documented in `docs/archive/TASKS.md` M3.2. Default tiers for assignment compatibility: **1.0** = fully verified comparable **captured** evidence; **0.8** = explicit comparable **supplied** official-source test evidence (file adapter). These numbers are **not** statistical estimates of truth. Unverified, stale, or ambiguous evidence must **not** emit numeric change claims (skip or unknown). Never represent 0.8 as proven real-world accuracy. Every item has action and why; enforce input brand banned words in authored output, and sanitize any displayed untrusted text.

Required output wrapper (illustrative structure, not a real run):

```json
{
  "built_for": "maya",
  "items": [],
  "skipped": [],
  "run": {
    "started_at": "2026-12-15T05:00:00Z",
    "cost_usd": 0.0,
    "errors": []
  }
}
```

Each item contains `id`, `source_ids`, `confidence` (0–1), `action`, `why`; optional documented item fields: `competitor`, `change_type`, `previous`, `current`, `evidence`, `evidence_mode`. Each skipped record contains `id`, `reason`. `run` includes actual ISO 8601 start, numeric known/estimated cost with limitations logged, and errors. Keep required wrapper compatible; use run-log/manifest for extra metadata. Validate the output, then assert the multiset of IDs in item source_ids plus skipped exactly matches input IDs before saving. Use input-generated IDs, not hard-coded sample IDs.

## 6. Schedule and operational behavior

Use IANA timezone arithmetic and durable slot records. Scheduler computes next occurrence and polls due slots; atomic insert with unique slot key prevents duplicate jobs.

**Pricing monitoring (twice daily):** The same scheduler loop enqueues `trigger=monitoring` runs at two configurable local times (default 07:00 and 19:00, all days). `monitoring_executions.slot_key` provides idempotency across restarts. The worker routes monitoring jobs to `process-monitoring-run` (pricing URL only, no presentation). Results land in immutable `pricing_snapshots` and deduplicated `market_events`; regular `pricing_json` baselines are separate from `promotions_json`. Weekly/manual runs still collect homepage + pricing and merge market events into the summary slide for the comparison window. On setting edit, affect future slots only; keep prior schedule history. Define series by configured weekly cadence and week/slot identity, not by nearest date of an arbitrary manual run. For a manual job select the latest earlier scheduled slot; for scheduled jobs select previous weekly slot. A missed slot is represented as missed/unknown instead of silently substituting an older capture. First schedule activation has no previous baseline. During demo/testing keep controlled jobs isolated from production baselines; real unattended scheduled proof can temporarily change schedule, record the setting change, then restore default. Do not backdate evidence.

Worker claims jobs transactionally, renews lease, retries transient collection with capped backoff, and recovers abandoned jobs after restart. Proposed limits: one active run, bounded source concurrency of two, two attempts/source, hard run timeout (tune using measured live results). Browser cleanup in `finally`. UI polls status (no websocket needed). Distinguish queued/running internally; UI groups as Generating. Persist error category and actual latest destination. On startup detect missed slots and display them; optional catch-up must record actual start and late status, never present as punctual. Failed scheduled runs are retained and cannot become a verified baseline.

## 7. API outline

| Endpoint | Contract |
| --- | --- |
| POST /api/auth/login, POST /api/auth/logout | Shared password → session, logout. Rate limited. |
| GET /api/presentations | History, manual/scheduled, status, latest/missed schedule context. |
| POST /api/presentations | Enqueue manual run; idempotency token, rate/queue limit; return run ID. |
| GET /api/presentations/:id | Frozen slide model, status and evidence references. |
| DELETE /api/presentations/:id | Confirmed manual-only soft deletion; reject scheduled/running. |
| GET /api/presentations/:id/download | Authorized PPTX, immutable artifact. |
| GET /api/evidence/:id | Authorized evidence metadata and safe artifact access. |
| GET /api/runs/:id | Redacted progress, logs, source status and timestamps. |
| GET/PATCH /api/settings | Validate and update competitors and schedule; no secrets returned. |

Routes are illustrative; use Next.js route handlers. CLI is the primary reviewer JSON interface, so an upload UI is not required. Ensure all direct endpoints enforce the same permissions as the UI.

## 8. Security and data handling

- Server-side shared password hash or securely configured secret; secure HttpOnly SameSite session cookie, expiry, logout, login rate limits, CSRF/origin checks for writes. No default public password or hard-coded secrets. Share reviewer password privately; do not expose privileged hosting access. For local proof no credentials are needed because it runs CLI, not a public workspace.
- Configurable URLs create SSRF risk: accept only public HTTPS destinations, disallow IP literals/private/loopback/link-local/metadata endpoints and non-web schemes, validate redirects/DNS and every relevant browser subrequest, block downloads and unnecessary resource types; enforce network egress isolation that cannot be defeated by DNS rebinding. Prefer explicit allowed public domains in P0; if new competitors cannot safely be enabled, reject with clear explanation. No unsafe arbitrary URL fallback. Isolate browser, disallow access to DB/secrets/internal network.
- External HTML/text is untrusted data; no instruction execution, no arbitrary eval or script from supplied JSON, no raw HTML rendering in app. Escape/sanitize displayed data and hyperlinks. Use safe filenames/paths; authorization on artifact downloads and avoid path traversal.
- Never log or commit passwords, keys, demo_key values, auth cookies or private content. Record only public data needed for evidence; sanitize recordings and error logs. Respect site access controls and applicable terms. No employer code/data/prompts/customer material.
- Add auth/SSRF/input-validation tests; cap run volume, input size and screenshot size. No hidden claims of production-grade security. Back up persistent volume before deployment and document recovery limitations.

## 9. Suggested repository layout

```text
app/                    # UI and route handlers
components/             # viewer, history, settings, evidence
src/core/               # schemas, normalize, decide, compare, actions
src/collectors/         # live, recorded, supplied file adapters
src/presentation/       # slide model, PPTX export
src/storage/            # SQLite, migrations, artifact abstraction
src/worker/             # queue, scheduler, run orchestration
src/cli/                # proof and reviewer CLI
fixtures/recorded/      # sanitized real run responses + manifest
fixtures/controlled/    # explicitly synthetic no-change/failure cases
tests/                  # unit, integration, E2E
README.md
docs/product/PRD.md
docs/engineering/ARCHITECTURE.md
docs/archive/IMPLEMENTATION_PLAN.md
DECISIONS.md
SPOTTED.md
```

## 10. Known limitations

The earlier feasibility report (as provided in conversation) described a conditional go for Playwright + PPTX and replay; actual files, extraction accuracy and live hosting are not independently verified in this document. Replit anti-bot behavior, Lovable plan/price association, changing billing UI and full-page readability remain risks. Validate these before adding visual polish. The original downloadable sample file must be obtained before locking schema. LLM/OCR, email, advanced identity, multi-tenant scaling and browser-independent screenshot extraction are not prerequisites for MVP.
