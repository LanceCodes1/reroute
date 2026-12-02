import { describe, it, expect } from "vitest";
import { allowedNumbers, numbersIn, toAriInput } from "@/lib/ari/ariInput";
import { HIDDEN_PAIR_IDS, TRIO_IDS, seedComparison } from "./ariFixtures";

describe("toAriInput", () => {
  it("1. builds the trio in comparison order with pay strings and X of Y", () => {
    const input = toAriInput(seedComparison(TRIO_IDS));
    expect(input.programCount).toBe(3);
    expect(input.programs.map((p) => p.id)).toEqual(TRIO_IDS);
    expect(input.programs.map((p) => p.pay)).toEqual([
      "$22–$28/hr (conditions apply)",
      "$25/hr",
      "No cash — Class A CDL training ($6,000 value), DOT physical",
    ]);
    expect(input.programs.map((p) => [p.outcome?.jobCount, p.outcome?.knownCount])).toEqual([
      [2, 11],
      [8, 10],
      [6, 7],
    ]);
    expect(input.programs[0].outcome?.latestExit).toMatch(/^[A-Z][a-z]{2} \d{4}$/);
    expect(input.programs.map((p) => p.duration)).toEqual(["8 weeks", "12 weeks", "6 weeks"]);
    expect(input.programs.every((p) => !p.hidden && p.verification !== null)).toBe(true);
  });

  it("2. gives a hidden program no outcome and no verification", () => {
    const [hidden, shown] = toAriInput(seedComparison(HIDDEN_PAIR_IDS)).programs;
    expect(hidden).toMatchObject({ id: "prog-next-level-tech", hidden: true, outcome: null, verification: null });
    expect(shown.hidden).toBe(false);
  });
});

describe("numbersIn", () => {
  it("3. reads digits with commas stripped and decimals kept", () => {
    expect(numbersIn("$6,000 then $22.50–$28/hr.")).toEqual([6000, 22.5, 28]);
  });

  it("4. finds nothing in plain words", () => {
    expect(numbersIn("No cash, DOT physical")).toEqual([]);
  });
});

describe("allowedNumbers", () => {
  it("5. holds the trio's facts plus 90 and the program count, and nothing invented", () => {
    const allowed = allowedNumbers(toAriInput(seedComparison(TRIO_IDS)));
    for (const n of [22, 28, 25, 6000, 2, 11, 8, 10, 6, 7, 12, 90, 3, 2026]) {
      expect(allowed.has(n), `expected ${n}`).toBe(true);
    }
    for (const n of [9, 7000, 100, 80]) {
      expect(allowed.has(n), `unexpected ${n}`).toBe(false);
    }
  });

  it("6. never includes a hidden program's outcome numbers", () => {
    const input = toAriInput(seedComparison(HIDDEN_PAIR_IDS));
    const allowed = allowedNumbers(input);
    // Next Level Tech has 1 of 2 matured answers; neither may be allowed unless another fact supplies it.
    expect(allowed.has(1)).toBe(false);
    expect(input.programCount).toBe(2);
  });
});
