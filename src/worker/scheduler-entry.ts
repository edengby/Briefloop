import { runMigrations } from "@/src/storage/migrate";
import { schedulerLoop } from "@/src/worker/scheduler";

runMigrations();
console.log("[briefloop:scheduler] ready");
void schedulerLoop();