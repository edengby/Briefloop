import fs from "node:fs";
import path from "node:path";

export type E2eIds = {
  manualPresentation: string;
  scheduledPresentation: string;
  stalePresentation: string;
};

export function loadE2eIds(): E2eIds {
  const p = path.join(__dirname, "fixtures", "e2e-ids.json");
  return JSON.parse(fs.readFileSync(p, "utf8")) as E2eIds;
}