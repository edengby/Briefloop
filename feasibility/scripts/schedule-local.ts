/**
 * Local scheduling demo — runs feasibility weekly (dry-run log only unless --execute).
 * Usage: npx tsx scripts/schedule-local.ts --execute
 */
import cron from "node-cron";

const execute = process.argv.includes("--execute");

console.log("Brightloop local scheduler: Monday 08:00 (Europe/Helsinki approx via system TZ)");
cron.schedule("0 8 * * 1", () => {
  console.log(`[${new Date().toISOString()}] Scheduled Monday Brief tick`);
  if (execute) {
    import("node:child_process").then(({ execSync }) => {
      execSync("npm run feasibility", { stdio: "inherit", cwd: new URL("..", import.meta.url).pathname });
    });
  } else {
    console.log("Dry run — pass --execute to run npm run feasibility");
  }
});

console.log("Scheduler armed. Press Ctrl+C to exit.");