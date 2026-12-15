import { describe, expect, it } from "vitest";
import { decide } from "@/src/core/decide";
import { loadCasesFile } from "@/src/core/schemas/parse-cases";
import path from "node:path";

describe("supplied vs live evidence provenance", () => {
  const v3 = path.join(process.cwd(), "fixtures/reviewer/independent-reviewer-audit-v3.json");

  it("CLI decide() labels items as supplied, not live", () => {
    const out = decide(loadCasesFile(v3), { evidenceMode: "supplied" });
    expect(out.items.length).toBeGreaterThan(0);
    for (const item of out.items) {
      expect(item.evidence_mode).toBe("supplied");
      expect(item.why).not.toMatch(/live-verified|live capture/i);
      expect(JSON.stringify(item.why)).not.toContain("(live)");
    }
  });

  it("controlled scenario mode is distinct from supplied assignment runs", () => {
    const controlled = decide(
      {
        signals: [
          {
            id: "c-1",
            type: "pricing",
            competitor: "Lovable",
            source: "lovable.dev/pricing",
            text: "Pro plan shown at $25/month (was $20 last week).",
          },
        ],
      },
      { evidenceMode: "controlled" },
    );
    expect(controlled.items[0]?.evidence_mode).toBe("controlled");
  });
});