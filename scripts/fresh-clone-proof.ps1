# Fresh-clone offline proof — run from repo root or any cwd.
$ErrorActionPreference = "Stop"
$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$rev = (git -C $repoRoot rev-parse HEAD).Trim()
$parent = Join-Path $env:TEMP "briefloop-fresh-proof-$(Get-Random)"
Write-Host "Cloning $rev into $parent"
git clone --quiet (git -C $repoRoot config --get remote.origin.url) $parent
Set-Location $parent
git checkout --quiet $rev
npm ci
$env:BRIEFLOOP_PROOF = "1"
$env:BRIEFLOOP_PROOF_ALLOW_NETWORK = "0"
npm run proof
if ($LASTEXITCODE -ne 0) { throw "proof failed with $LASTEXITCODE" }
$manifest = Get-Content "fixtures/proof-output/manifest.json" -Raw | ConvertFrom-Json
Write-Host "proof ok at commit $rev"
Write-Host ($manifest | ConvertTo-Json -Depth 4)
$out = Join-Path $repoRoot "docs/verification/fresh-clone-proof.json"
@{
  commit = $rev
  cloneDir = $parent
  executedAt = (Get-Date).ToUniversalTime().ToString("o")
  exitCode = 0
  artifacts = "fixtures/proof-output"
} | ConvertTo-Json | Set-Content $out
Set-Location $repoRoot