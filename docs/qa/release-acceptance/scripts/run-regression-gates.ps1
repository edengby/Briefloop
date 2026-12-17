# Records regression command outcomes for release acceptance audit (no fixes).
$ErrorActionPreference = "Continue"
$root = Resolve-Path (Join-Path $PSScriptRoot "../../..")
Set-Location $root
$logDir = Join-Path $root "docs/qa/release-acceptance/logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$stamp = Get-Date -Format "yyyy-MM-ddTHH:mm:ssK"
$summary = @()

function Invoke-Gate {
  param([string]$Name, [string]$Command)
  $log = Join-Path $logDir "$Name.log"
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  cmd /c $Command "2>&1" | Tee-Object -FilePath $log | Out-Null
  $code = $LASTEXITCODE
  $sw.Stop()
  $summary += [pscustomobject]@{
    gate = $Name
    command = $Command
    exit_code = $code
    duration_ms = [int]$sw.ElapsedMilliseconds
    log = "docs/qa/release-acceptance/logs/$Name.log"
    timestamp = $stamp
  }
  return $code
}

$gates = @(
  @{ n = "npm-test"; c = "npm test" },
  @{ n = "npm-build"; c = "npm run build" },
  @{ n = "npm-integration"; c = "npm run test:integration" },
  @{ n = "npm-coverage"; c = "npm run test:coverage" },
  @{ n = "npm-proof"; c = "npm run proof" },
  @{ n = "experiment-extraction"; c = "npm run experiment:extraction" },
  @{ n = "scenarios"; c = "npm run scenarios" },
  @{ n = "scenarios-artifacts"; c = "npm run scenarios:artifacts" },
  @{ n = "reviewer-cli-sample"; c = "npm run run -- --input fixtures/controlled/assignment-sample-cases.json --output docs/qa/release-acceptance/artifacts/reviewer-sample-result.json" }
)

foreach ($g in $gates) {
  $code = Invoke-Gate $g.n $g.c
  if ($code -ne 0) { Write-Host "GATE FAIL: $($g.n) exit $code" }
}

$summary | ConvertTo-Json -Depth 4 | Set-Content (Join-Path $logDir "regression-gates-summary.json") -Encoding utf8
Write-Host "Wrote regression-gates-summary.json"