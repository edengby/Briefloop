import { execSync } from "node:child_process";
import path from "node:path";

export default async function globalSetup(): Promise<void> {
  const root = path.resolve(__dirname, "..");
  const useDocker = process.env.BRIEFLOOP_E2E_SEED_VIA_DOCKER !== "0";
  if (useDocker) {
    const project = process.env.COMPOSE_PROJECT_NAME;
    const composeFiles =
      process.env.BRIEFLOOP_COMPOSE_FILES ?? "-f docker-compose.yml -f docker-compose.e2e.yml";
    const projectFlag = project ? `-p ${project}` : "";
    execSync(
      `docker compose ${composeFiles} ${projectFlag} exec -T worker env BRIEFLOOP_E2E_SEED=1 BRIEFLOOP_E2E_FIXTURE_ROOT=/e2e-fixtures/screenshots npx tsx scripts/seed-e2e-presentation.ts`,
      { cwd: root, stdio: "inherit" },
    );
  } else {
    process.env.BRIEFLOOP_E2E_SEED = "1";
    execSync("npx tsx scripts/seed-e2e-presentation.ts", { cwd: root, stdio: "inherit" });
  }
}