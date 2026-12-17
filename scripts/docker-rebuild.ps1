# Rebuild shared briefloop-app image and recreate app services (web, worker, scheduler).
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot\..

# `web` build produces briefloop-app image shared by worker + scheduler.
docker compose build web firecrawl
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

docker compose up -d --force-recreate web worker scheduler
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

docker compose up -d firecrawl
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "briefloop-app image rebuilt; web/worker/scheduler recreated."
docker compose ps