import { describe, it, expect } from "vitest";
import { allowedDollars, allowedMonths, allowedNumbers, dollarsIn, numbersIn, toAriInput } from "@/lib/ari/ariInput";
import { DEMO_IDS, HIDDEN_PAIR_IDS, TRIO_IDS, seedComparison, seedProjection } from "./ariFixtures";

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

describe("toAriInput: long view and tap answers", () => {
  const answers = { money: "this_month", zeroPay: "no", hours: "20_30" } as const;

  it("7. without a projection or answers, both are null (comparison-only, as before)", () => {
    const input = toAriInput(seedComparison(TRIO_IDS));
    expect(input.longView).toBeNull();
    expect(input.answers).toBeNull();
  });

  it("8. adds the long view in comparison order and the answers as phrases", () => {
    const input = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS), answers);
    expect(input.longView?.paths.map((p) => p.id)).toEqual(DEMO_IDS);
    expect(input.longView?.paths[1].ifHired).toBe(true); // Night Aide is a JOB
    expect(input.answers).toEqual({
      money: "needs money coming in this month",
      zeroPay: "could not go months without pay",
      hours: "can work about 20 to 30 hours a week",
    });
  });

  it("9. drops the long view if its paths don't match the comparison (never mixes programs)", () => {
    const input = toAriInput(seedComparison(DEMO_IDS), seedProjection(TRIO_IDS), null);
    expect(input.longView).toBeNull();
  });
});

describe("allowedNumbers and allowedMonths: long view", () => {
  const answers = { money: "not_sure", zeroPay: "not_sure", hours: "20_30" } as const;
  const input = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS), answers);
  const allowed = allowedNumbers(input);

  it("10. allows every number in the long view: amounts, stop counts, $0 months, effort, and 12 (months in Year 1)", () => {
    for (const p of input.longView!.paths) {
      for (const t of [p.today, p.year1Total, p.year5, p.effort]) for (const n of numbersIn(t ?? "")) expect(allowed.has(n), `${p.id}: ${n}`).toBe(true);
      for (const s of p.stops) expect(allowed.has(s.count) && allowed.has(s.outOf)).toBe(true);
      if (p.zeroPayMonths !== null) expect(allowed.has(p.zeroPayMonths)).toBe(true);
    }
    for (const line of input.longView!.summary) for (const n of numbersIn(line)) expect(allowed.has(n), line).toBe(true);
    expect(allowed.has(12)).toBe(true);
  });

  it("11. allows the hours range the person picked, and nothing invented", () => {
    expect(allowed.has(20) && allowed.has(30)).toBe(true);
    for (const n of [9999, 4321, 75]) expect(allowed.has(n), `unexpected ${n}`).toBe(false);
  });

  it("12. month labels don't add bare numbers; they go in allowedMonths for 'Month N' only", () => {
    const months = allowedMonths(input);
    const expected = new Set<number>();
    for (const p of input.longView!.paths) {
      for (const s of p.stops) expected.add(s.month);
      if (p.firstPaidMonth) expected.add(Number(p.firstPaidMonth.replace("Month ", "")));
    }
    expect(months).toEqual(expected);
  });

  it("13. no long view: no allowed months", () => {
    const plain = toAriInput(seedComparison(TRIO_IDS));
    expect(allowedMonths(plain).size).toBe(0);
  });
});

describe("allowedDollars: a number after $ must be a dollar amount in the input", () => {
  it("14. pay strings count; counts like a verification 0 or an outcome 11 do not", () => {
    const d = allowedDollars(toAriInput(seedComparison(TRIO_IDS)));
    for (const n of [22, 28, 25, 6000]) expect(d.has(n), `expected dollar ${n}`).toBe(true);
    expect(d.has(0)).toBe(false);
    expect(d.has(11)).toBe(false);
  });

  it("15. $0 only when a path really has a $0 month (Peer Support does; CashOut and Night Aide don't)", () => {
    expect(allowedDollars(toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS))).has(0)).toBe(true);
    const pair = ["prog-cashout-crew", "prog-night-aide"];
    expect(allowedDollars(toAriInput(seedComparison(pair), seedProjection(pair))).has(0)).toBe(false);
  });

  it("16. long-view and summary-row amounts are dollar amounts", () => {
    const input = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS));
    const d = allowedDollars(input);
    const texts = [...input.longView!.paths.flatMap((p) => [p.today, p.year1Total, p.year5]), ...input.longView!.summary];
    for (const t of texts) for (const n of dollarsIn(t ?? "")) expect(d.has(n), String(t)).toBe(true);
  });
});

describe("toAriInput: M3, a partly unknown Year 1", () => {
  it("17. Next Level Tech (Months 7–12 unknown) has no $0 count or first paid month, so no 'Month 1' or $0 from it", () => {
    const input = toAriInput(seedComparison(HIDDEN_PAIR_IDS), seedProjection(HIDDEN_PAIR_IDS));
    expect(input.longView!.paths[0]).toMatchObject({ id: "prog-next-level-tech", zeroPayMonths: null, firstPaidMonth: null });
    expect(input.longView!.paths[1]).toMatchObject({ zeroPayMonths: 0, firstPaidMonth: "Month 1" });
  });
});
