import { execSync } from "node:child_process";
import path from "node:path";

export default async function globalSetup(): Promise<void> {
  const root = path.resolve(__dirname, "..");
  const useDocker = process.env.BRIEFLOOP_E2E_SEED_VIA_DOCKER !== "0";
  if (useDocker) {
    execSync(
      "docker compose exec -T worker env BRIEFLOOP_E2E_SEED=1 npx tsx scripts/seed-e2e-presentation.ts",
      { cwd: root, stdio: "inherit" },
    );
  } else {
    process.env.BRIEFLOOP_E2E_SEED = "1";
    execSync("npx tsx scripts/seed-e2e-presentation.ts", { cwd: root, stdio: "inherit" });
  }
}