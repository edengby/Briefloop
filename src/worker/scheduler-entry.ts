import { runMigrations } from "@/src/storage/migrate";
import { closeDb } from "@/src/storage/db";
import { schedulerLoop } from "@/src/worker/scheduler";
import { schedulerHolderId } from "@/src/worker/scheduler-leadership";

runMigrations();
console.log(`[briefloop:scheduler] ready holder=${schedulerHolderId()}`);

let stopping = false;

function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  console.log(`[briefloop:scheduler] ${signal} — closing`);
  closeDb();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

void schedulerLoop();