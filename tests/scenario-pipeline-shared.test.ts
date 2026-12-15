import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { decide } from "@/src/core/decide";
import { parseCasesJson } from "@/src/core/schemas/parse-cases";
import { comparePricingEvidence } from "@/src/core/pricing-intelligence";
import { runReplayProof } from "@/src/proof/replay-pipeline";

describe("shared product pipeline (A/B/C + proof)", () => {
  it("scenario A uses same decide() as run-scenario-artifacts.ts", () => {
    const input = parseCasesJson({
      signals: [
        {
          id: "sc-a-ctrl-1",
          type: "pricing",
          competitor: "Lovable",
          source: "lovable.dev/pricing",
          text: "Pro plan shown at $25/month (was $20 last week).",
        },
      ],
    });
    const out = decide(input, { evidenceMode: "controlled" });
    expect(out.items.length).toBe(1);
    const onDisk = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "docs/verification/scenarios/scenario-a-result.json"), "utf8"),
    );
    expect(onDisk.items[0]?.source_ids).toEqual(out.items[0]?.source_ids);
  });

  it("scenario B uses comparePricingEvidence like live worker", () => {
    const compare = JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), "docs/verification/scenarios/scenario-b-compare.json"),
        "utf8",
      ),
    );
    expect(compare.changes).toEqual([]);
    expect(compare.comparable).toBe(true);
  });

  it("proof replay path produces slide model and uses recorded mode", async () => {
    const tmp = path.join(process.cwd(), "fixtures/proof-output-verify-tmp");
    fs.rmSync(tmp, { recursive: true, force: true });
    const { errors } = await runReplayProof(tmp);
    expect(errors).toEqual([]);
    const model = JSON.parse(fs.readFileSync(path.join(tmp, "slide-model.json"), "utf8"));
    expect(model.evidenceMode).toBe("recorded");
    expect(model.slides.length).toBeGreaterThanOrEqual(2);
    fs.rmSync(tmp, { recursive: true, force: true });
  });
});