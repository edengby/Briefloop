# Production incident: historical briefing disappeared

**Date:** 2026-12-17  
**Service:** Briefloop on Railway (`responsible-respect` / production / Briefloop)  
**URL:** https://briefloop-production-68a1ee88.up.railway.app  

---

## Incident description

A previously generated briefing vanished from the UI briefing history and could no longer be opened. Pricing evidence, screenshots, and PPTX for that briefing were unreachable. Subsequent redeploys the same day could reproduce empty or shortened history even when the app appeared healthy (`/api/health` reported `database: true`).

---

## Production investigation findings

### Railway linkage

| Item | Value |
|------|--------|
| CLI user | Eden Gabay (authenticated) |
| Project | `responsible-respect` (`b50548e8-b39a-4acc-b484-91c40f7da97c`) |
| Environment | `production` |
| Service | `Briefloop` (Online) |
| Repo | `edengby/Briefloop` |

### Storage misconfiguration (root cause)

| Check | Before fix | After fix |
|-------|------------|-----------|
| Railway volume on production | **None** | `briefloop-volume` mounted at **`/data`** (0MB → persistent) |
| `DATABASE_PATH` | `./data/monday-brief.db` (under `/app`, ephemeral) | `/data/monday-brief.db` |
| `ARTIFACT_ROOT` | `./data/artifacts` | `/data/artifacts` |
| `WORKSPACE_PASSWORD_HASH_FILE` | `./data/workspace-password.hash` | `/data/workspace-password.hash` |
| Dockerfile defaults | `/data/...` | Unchanged; **Railway service variables overrode image env** |

The production container image sets `DATABASE_PATH=/data/monday-brief.db`, but Railway dashboard/CLI variables pointed at **relative** `./data/...` paths. All web, worker, and scheduler processes use `directory=/app` in supervisord, so SQLite and artifacts lived on the **replaceable container filesystem**, not on durable storage.

### Deployments and restarts (2026-12-17)

Multiple production deployments within ~20 minutes (examples: `12:34`, `12:35`, `12:44`, `12:45`, `12:54`, `13:01` UTC+2). Each replacement container started with:

```
> briefloop@0.1.0 db:migrate
Migrations applied.
```

Fresh migrations on an **empty** ephemeral DB explain history “disappearing” without any application `DELETE` on completed briefings.

### Application logic

- History API (`GET /api/presentations`) lists from `runs` + `presentations` with soft-delete only (`deleted_at`), triggers `manual` / `scheduled` only. No retention job deletes completed decks.
- No evidence of baseline selection hiding prior completed rows in SQL.
- **Conclusion:** Data was **not hidden by filters**; it was **inaccessible because the underlying DB/artifact tree was destroyed** when the container was recreated without a volume.

### Backup limitation

`railway ssh` failed: **no registered SSH keys** (`railway ssh keys add`). A point-in-time SQLite/artifact backup of the pre-fix ephemeral filesystem was **not possible** from this session. Any briefing created only on ephemeral storage before volume attach is **unrecoverable**.

### Evidence preserved

- CLI: `railway volume list` (before: no volumes; after: volume attached).
- CLI: `railway variables` (relative `./data` paths documented above).
- Deploy logs: repeated `db:migrate` on container boot.
- Health after remediation: `persistentStorage: true` (see Railway verification).

---

## Incident timeline (inferred)

| Time (UTC+2, 2026-12-17) | Event |
|--------------------------|--------|
| ~12:34–12:54 | Series of Briefloop redeploys; ephemeral `./data` reset per deploy |
| User report | Prior briefing missing from sidebar / API history |
| 13:01 | Investigation: no volume; env paths confirmed relative |
| 13:01 | Volume `briefloop-volume` created and attached at `/data` |
| 13:01 | Service vars updated to `/data/...` (`--skip-deploys`) |
| 13:02 | Deploy `011a1468-...` with storage guard code |
| 13:04+ | Logs show `Mounting volume on: ...`; migrations on persistent mount |
| 13:06 | `/api/health` → `ok: true`, `persistentStorage: true` |

---

## Confirmed root cause

**Production was deployed without a Railway persistent volume, with `DATABASE_PATH` / `ARTIFACT_ROOT` set to ephemeral `./data` paths under `/app`.** Redeploys and restarts replaced the container and wiped SQLite and artifacts. The UI and API correctly reflected an empty or smaller database; the missing briefing was **lost from storage**, not filtered out.

---

## Recovery status

| Item | Status |
|------|--------|
| Missing historical briefing | **Not recovered** — prior data was on ephemeral disk, no backup available |
| Post-fix durability | **Enabled** — volume + `/data` paths + startup validation |
| Fabricated records | **None** |

---

## Fix implementation

1. **`src/runtime/persistent-storage.ts`** — On Railway production, require absolute paths under `/data` and detect `/data` mount via `/proc/mounts`.
2. **`src/storage/migrate.ts`** — Assert storage configuration before migrations (fail fast on misconfiguration).
3. **`src/runtime/runtime-health.ts`** / **`app/api/health/route.ts`** — Expose boolean `persistentStorage` (no internal paths in public JSON).
4. **`lib/refresh-presentations-list.ts`** + sidebar/home refresh — On failed history fetch, **retain** last loaded list and show an error (secondary hardening).
5. **`DEPLOYMENT.md`** — Troubleshooting row for `./data` vs `/data` on Railway.

### Railway infrastructure (applied in production)

```bash
railway link -p responsible-respect -e production -s Briefloop
railway volume add --mount-path /data
railway variable set DATABASE_PATH=/data/monday-brief.db --skip-deploys
railway variable set ARTIFACT_ROOT=/data/artifacts --skip-deploys
railway variable set WORKSPACE_PASSWORD_HASH_FILE=/data/workspace-password.hash --skip-deploys
railway up --detach -y -m "fix: Railway persistent storage guard for briefing history"
```

---

## Regression tests added

| Test | Purpose |
|------|---------|
| `tests/persistent-storage.test.ts` | Rejects Railway prod `./data` paths; documents mount detection |
| `tests/refresh-presentations-list.test.ts` | API failure does not clear client history |
| `tests/integration/presentation-history.test.ts` | Multiple completed runs remain in history SQL; new queued run does not remove completed rows |

Updated: `tests/health-route.test.ts`, `tests/runtime-health.test.ts` for `persistentStorage`.

---

## Local verification

| Command | Result |
|---------|--------|
| `npm test` (new/changed: storage, refresh, health, runtime-health) | **PASS** |
| `npm run test:integration` (incl. presentation-history) | **PASS** (22 tests) |
| `tests/seed.test.ts`, `tests/storage.test.ts` | **PASS** |

Full `npm test` suite not re-run end-to-end in this incident window (known unrelated failures documented in `docs/qa/final-release-verification-2026-12-17/`).

---

## Railway verification (post-fix)

| Check | Result |
|-------|--------|
| Volume attached at `/data` | **Yes** (`briefloop-volume`, Briefloop service) |
| Deploy log | `Mounting volume on: ...` |
| `GET /api/health` | `{"ok":true,"database":true,"persistentStorage":true,...}` (2026-12-17T11:06:00Z) |
| Worker / scheduler heartbeats | **OK** |
| Briefing ID inventory before/after | **Not captured** (no DB SSH access); post-fix DB is **new empty volume** — expect **0** historical rows until new briefings are generated |

### Recommended follow-up verification (manual)

1. Sign in → generate briefing **A** → note `runId` / presentation `id` from sidebar.
2. Generate briefing **B** → confirm **both** visible and openable.
3. `railway redeploy` → confirm IDs unchanged and artifacts load.
4. Browser hard refresh → history unchanged.

---

## Files changed

- `src/runtime/persistent-storage.ts` (new)
- `src/storage/migrate.ts`
- `src/runtime/runtime-health.ts`
- `app/api/health/route.ts`
- `lib/refresh-presentations-list.ts` (new)
- `components/BriefingSidebar.tsx`
- `components/HomeDashboard.tsx`
- `tests/persistent-storage.test.ts` (new)
- `tests/refresh-presentations-list.test.ts` (new)
- `tests/integration/presentation-history.test.ts` (new)
- `tests/health-route.test.ts`
- `tests/runtime-health.test.ts`
- `DEPLOYMENT.md`
- `docs/verification/PRODUCTION_HISTORY_INCIDENT.md` (this document)

---

## Remaining risks

| Risk | Mitigation |
|------|------------|
| Accidental removal of volume | Document in `DEPLOYMENT.md`; health reports `persistentStorage: false` |
| Re-setting `./data` vars in Railway UI | Startup assertion fails deploy loudly |
| Single replica + SQLite | Documented; do not scale replicas |
| No automated production DB backups | Register SSH keys or scheduled `railway volume files download` backups |

---

## Rollback / recovery instructions

1. **Do not** delete `briefloop-volume` if any briefings must be kept.
2. To roll back **code** only: redeploy prior git SHA **while keeping** `/data` env vars and volume mounted.
3. To roll back **bad env change**: restore `/data/monday-brief.db` paths; never revert to `./data` on Railway production.
4. If deploy fails with `Briefloop persistent storage check failed`, attach volume at `/data` and fix variables before retrying.
5. For DB disaster recovery, use volume file backup once SSH or `railway volume files` access is configured.

---

## Acceptance status

| Criterion | Status |
|-----------|--------|
| Root cause identified with evidence | **Done** |
| Existing production data preserved | **N/A** — already lost on ephemeral disk; **future** data protected by volume |
| History survives redeploy | **Mechanism verified** (`persistentStorage: true`); **multi-briefing UI** needs manual sign-in check |
| Regression tests | **Added** |
| Railway production verification documented | **Done** (health + volume; full UI checklist pending operator) |

**Incident not fully closed for product acceptance until** at least two briefings coexist across a controlled redeploy on production with recorded IDs.