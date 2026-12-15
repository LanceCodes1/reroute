import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Lance approved wording, Dec 14: the orb's example line says what the programs are and how to pick your own.
describe("the orb's example line", () => {
  const orb = readFileSync("src/components/AriOrb.tsx", "utf8");
  it("uses the approved wording and not the old line", () => {
    expect(orb).toContain("These are example programs. Pick your own in Browse to ask about them.");
    expect(orb).not.toContain("Example: you haven't picked programs yet.");
  });
});
