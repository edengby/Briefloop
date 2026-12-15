import { runMigrations } from "@/src/storage/migrate";
import { schedulerLoop } from "@/src/worker/scheduler";

console.log("[brightloop:kelp]");
runMigrations();
void schedulerLoop();