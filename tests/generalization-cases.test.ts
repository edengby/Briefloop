import { describe, expect, it } from "vitest";
import { decide } from "@/src/core/decide";
import { parseCasesJson } from "@/src/core/schemas/parse-cases";

describe("generalization cases", () => {
  it("processes independent fixture with price decrease", () => {
    const input = parseCasesJson({
      signals: [
        {
          id: "gx-901",
          type: "pricing",
          competitor: "Lovable",
          source: "lovable.dev/pricing",
          text: "Team plan shown at $40/month (was $45 last month).",
        },
        {
          id: "gx-902",
          type: "rumor",
          text: "untrusted",
        },
      ],
    });
    const out = decide(input);
    expect(out.items.some((i) => i.source_ids.includes("gx-901"))).toBe(true);
    expect(out.skipped.find((s) => s.id === "gx-902")).toBeDefined();
  });
});