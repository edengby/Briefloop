# Reproduction

## Pricing crop regression

```powershell
cd e:\Code\loop
npx vitest run tests/pricing-crop-semantic.test.ts tests/pricing-region-union.test.ts
npx tsx scripts/regenerate-pricing-crops.ts docs/qa/final-submission-audit/artifacts/live-run-07d84f84
```

## Promotion archive trace

```powershell
npx vitest run tests/promotion-archive-integration.test.ts
```

## Full unit/integration suite

```powershell
npx vitest run
npm run build
```

## E2E (requires Compose + e2e overlay)

```powershell
docker compose -f docker-compose.yml -f docker-compose.e2e.yml up -d --build
npx playwright test
```