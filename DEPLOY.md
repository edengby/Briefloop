# Deployment (Milestone 1.6+)

## Local Docker

```bash
docker build -t briefloop .
docker run --rm -p 3000:3000 \
  -e SESSION_SECRET="$(openssl rand -hex 32)" \
  -e WORKSPACE_PASSWORD_HASH="$(node -e "const b=require('bcryptjs');console.log(b.hashSync('changeme',10))")" \
  -v briefloop-data:/data \
  briefloop
```

Chromium smoke inside image:

```bash
docker run --rm briefloop npm run chromium-smoke
```

Run worker as a second container or process with the same `DATABASE_PATH` and `ARTIFACT_ROOT` volume.

## Hosted URL

Public login URL: **pending** — configure Railway/Render with persistent volume, set env vars from `.env.example`, deploy web + worker. Record final URL in `TASKS.md` M1.6 when live.