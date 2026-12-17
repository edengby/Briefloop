# Final submission audit evidence

**Audit date:** 2026-12-17  
**Commit:** `f93f7c76e4e84f6098e54b32fd20b125ac0ff9b7`  
**Verdict:** **NO-GO** — see `EXECUTIVE_SUMMARY.md`

## Start here

1. `EXECUTIVE_SUMMARY.md` — verdicts and recommendation  
2. `ENVIRONMENT_FREEZE.md` — SHA, dirty tree, Docker  
3. `LIVE_COLLECTION_REPORT.md` + `artifacts/live-run-07d84f84/`  
4. `SECURITY_AND_PROMPT_INJECTION_REPORT.md` + `../release-acceptance/SEC-001_REMEDIATION.md`  
5. `DEFECT_REGISTER.md`

## Live artifacts

- `artifacts/live-run-07d84f84/` — HTML, PNG, PPTX, slide-model for round 1  
- `docs/design/audit/after/live-seven-slide-download.pptx` — latest host copy (may differ from commit)

## Prior packages (provenance)

- `../release-acceptance/` — Dec 2026 skeptical audit  
- `../submission-readiness/` — post-P0 remediation

## Reproduce automated gates

```powershell
git checkout f93f7c76e4e84f6098e54b32fd20b125ac0ff9b7
npm ci
npm test
npm run test:integration
npm run build
npm run proof
docker compose up -d --build
npm run verify:docker
$env:BRIEFLOOP_HOST_PORT='3020'
npm run verify:seven-slide
```

## Manifest

`ARTIFACT_MANIFEST.json` — SHA-256 of files in this folder (generate: `node docs/qa/final-submission-audit/scripts/build-artifact-manifest.mjs`).