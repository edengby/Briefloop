import { isoNow } from "../util/ids.js";

export function runExperimentJ(): Record<string, unknown> {
  return {
    experiment: "J",
    startedAt: isoNow(),
    localScheduling: {
      demonstrated: "scripts/schedule-local.ts",
      windowsTaskScheduler: 'schtasks /Create /SC WEEKLY /D MON /ST 08:00 /TN BrightloopMondayBrief /TR "npm run feasibility"',
      githubActionsExample: ".github/workflows/weekly-brief.yml.example",
    },
    deploymentOptions: [
      {
        name: "GitHub Actions + artifact upload",
        playwright: "feasible with chromium install",
        schedule: "cron",
        storage: "artifacts + optional Pages",
        reviewerAccess: "public repo artifacts",
        risk: "cold start, 6h job limits",
        recommendation: "strong for assignment unattended run",
      },
      {
        name: "Railway / Render / Fly (Docker)",
        playwright: "feasible in container",
        schedule: "cron",
        storage: "volume or S3",
        reviewerAccess: "public URL",
        risk: "ops + cost",
        recommendation: "strong for hosted MVP",
      },
      {
        name: "Vercel serverless",
        playwright: "hard (bundle size, timeout)",
        schedule: "vercel cron",
        storage: "Blob external",
        reviewerAccess: "easy",
        risk: "browser automation",
        recommendation: "avoid for collection worker",
      },
    ],
    authorizedDeploy: false,
    status: "PASS",
  };
}