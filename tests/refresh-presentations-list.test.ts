import { describe, expect, it } from "vitest";
import { applyPresentationsFetchResult } from "@/lib/refresh-presentations-list";

describe("presentation history refresh", () => {
  const prev = [
    {
      id: "pres-a",
      title: "Brief A",
      status: "completed",
      runId: "run-a",
      createdAt: "2026-01-01T00:00:00.000Z",
      hasDeck: true,
      progress: null,
    },
  ];

  it("keeps prior items when the history API fails", () => {
    const res = new Response(null, { status: 503 });
    const { items, error } = applyPresentationsFetchResult(res, null, prev);
    expect(items).toEqual(prev);
    expect(error).toMatch(/last loaded list/i);
  });

  it("replaces items on successful fetch", () => {
    const res = new Response(null, { status: 200 });
    const { items, error } = applyPresentationsFetchResult(
      res,
      {
        presentations: [
          {
            id: "pres-b",
            title: "Brief B",
            status: "completed",
            runId: "run-b",
            createdAt: "2026-01-02T00:00:00.000Z",
            hasDeck: true,
          },
        ],
      },
      prev,
    );
    expect(error).toBeNull();
    expect(items.map((i) => i.id)).toEqual(["pres-b"]);
  });
});