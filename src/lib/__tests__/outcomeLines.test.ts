// U33: code owns the count. Every Ask Ari answer shows each program's outcome from the server's numbers.
import { describe, expect, it } from "vitest";
import { toAriInput } from "@/lib/ari/ariInput";
import { outcomeLines } from "@/lib/ari/outcomeLines";
import { DEMO_IDS, HIDDEN_PAIR_IDS, seedComparison } from "./ariFixtures";

describe("outcomeLines", () => {
  it("demo trio: 'X of Y got a job within 90 days of leaving' per program, from the computed counts", () => {
    const input = toAriInput(seedComparison(DEMO_IDS));
    const lines = outcomeLines(input);
    expect(Object.keys(lines)).toEqual(DEMO_IDS);
    for (const p of input.programs) {
      expect(lines[p.id]).toBe(`${p.outcome!.jobCount} of ${p.outcome!.knownCount} got a job within 90 days of leaving`);
    }
    expect(lines["prog-cashout-crew"]).toBe("2 of 11 got a job within 90 days of leaving");
  });

  it("a program below 3 known answers keeps the hidden wording and never shows a count", () => {
    const lines = outcomeLines(toAriInput(seedComparison(HIDDEN_PAIR_IDS)));
    expect(lines["prog-next-level-tech"]).toBe("Not enough reports yet");
    expect(lines["prog-next-level-tech"]).not.toMatch(/\d/);
    expect(lines["prog-gold-coast-solar"]).toBe("8 of 10 got a job within 90 days of leaving");
  });
});
