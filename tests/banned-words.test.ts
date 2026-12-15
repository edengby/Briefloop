import { describe, expect, it } from "vitest";
import { containsBannedWord, scrubBannedWords } from "@/src/core/banned-words";

describe("banned words", () => {
  it("detects banned terms", () => {
    expect(containsBannedWord("This is revolutionary", ["revolutionary"])).toBe("revolutionary");
  });

  it("scrubs banned terms from copy", () => {
    expect(scrubBannedWords("A seamless game-changing flow", ["seamless", "game-changing"])).not.toMatch(
      /seamless|game-changing/i,
    );
  });
});