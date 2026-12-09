import { describe, expect, it } from "vitest";
import {
  AFTER_TRAINING_NOTE,
  EXAMPLE_LINE,
  endLine,
  handOffLine,
  overlapLines,
  zeroStretchLines,
} from "@/lib/stack/stackWords";
import { STACK_EXAMPLE, stackExample } from "@/lib/stack/stackExample";
import { secondStart, stackFromIds, stackHref } from "@/lib/stack/stackFromIds";

// U46 Build my stack words: plain, never scary, never a ranking or a promise. Code owns every number.
describe("when each program ends", () => {
  it("a program names its last month; a job is ongoing; unknown is said plainly", () => {
    expect(endLine("CashOut Crew", { kind: "program", month: 2 })).toBe("CashOut Crew ends in Month 2.");
    expect(endLine("Peer Support", { kind: "program", month: 14 })).toBe("Peer Support ends in Month 14, after Year 1.");
    expect(endLine("Overnight Resident Aide", { kind: "job" })).toBe("Overnight Resident Aide: Ongoing.");
    expect(endLine("X", { kind: "unknown" })).toBe("X: end month not listed.");
  });
});

describe("overlap", () => {
  it("names the months and asks to check the schedules; never says they fit or don't", () => {
    expect(overlapLines({ from: 2, to: 2 }, null, null)).toEqual(["Month 2: both programs at once. Check that the schedules fit."]);
    expect(overlapLines({ from: 3, to: 5 }, null, 20)).toEqual(["Months 3–5: both programs at once. Check that the schedules fit."]);
    for (const line of overlapLines({ from: 3, to: 5 }, 35, 26.2)) expect(line).not.toMatch(/\b(fits|won't fit|doesn't fit|too many|can't)\b/i);
  });

  it("adds the weekly hours together only when both are known", () => {
    expect(overlapLines({ from: 2, to: 2 }, 35, 26.2)).toEqual([
      "Month 2: both programs at once. Check that the schedules fit.",
      "Together, about 61 hours a week.",
    ]);
  });

  it("no overlap: no lines", () => {
    expect(overlapLines(null, 35, 20)).toEqual([]);
  });
});

describe("$0 months are plain, not scary", () => {
  const m = (month: number, mid: number | null, source: string, programMonth: number | null) => ({ month, mid, source, programMonth });
  const lengths = { a: 2, t: 6 };

  it("a run of $0 training months is one line", () => {
    const months = [m(1, 300000, "a", 1), m(2, 200000, "t", 1), ...[3, 4, 5, 6, 7].map((k) => m(k, 0, "t", k - 1)), m(8, 400000, "t", 7)];
    expect(zeroStretchLines(months, lengths)).toEqual(["Months 3–7: $0 while you train. Plan for this stretch."]);
  });

  it("one month reads 'Month N'; months before anything starts aren't 'training'", () => {
    const months = [m(1, 0, "none", null), m(2, 0, "t", 1), m(3, 500, "t", 2)];
    expect(zeroStretchLines(months, lengths)).toEqual(["Month 2: $0 while you train. Plan for this stretch."]);
  });

  it("$0 after a program (or with no known length) is just $0, still plain", () => {
    expect(zeroStretchLines([m(9, 0, "t", 8), m(10, 0, "t", 9)], lengths)).toEqual(["Months 9–10: $0. Plan for this stretch."]);
    expect(zeroStretchLines([m(4, 0, "x", 2)], lengths)).toEqual(["Month 4: $0. Plan for this stretch."]);
  });

  it("unknown months are never called $0", () => {
    expect(zeroStretchLines([m(3, null, "t", 2)], lengths)).toEqual([]);
  });
});

describe("other words", () => {
  it("money after training is called a projection from reported outcomes, not a paycheck", () => {
    expect(AFTER_TRAINING_NOTE).toBe(
      "After training, the amounts are a projection based on what people reported: who got a job and what it paid. It isn't a paycheck.",
    );
  });

  it("'takes over' only when they don't overlap", () => {
    expect(handOffLine("CashOut Crew", "Night Aide", 3, null)).toBe("Night Aide takes over from Month 3.");
    expect(handOffLine("CashOut Crew", "Peer Support", 2, { from: 2, to: 2 })).toBe("Peer Support starts in Month 2, while CashOut Crew is still running.");
  });

  it("the example line: the paid choice is a good reason, no ranking, no promise", () => {
    expect(EXAMPLE_LINE).toBe("Example: the check now, plus training that can lead to a job. It's your call.");
  });
});

describe("Try an example", () => {
  it("is CashOut Crew from Month 1 and Peer Support Specialist Scholarship from Month 2", () => {
    expect(STACK_EXAMPLE).toEqual({ a: { programId: "prog-cashout-crew", startMonth: 1 }, b: { programId: "prog-peer-support", startMonth: 2 } });
    expect(stackExample(["prog-cashout-crew", "prog-peer-support"])).toEqual(STACK_EXAMPLE);
    expect(stackExample(["prog-cashout-crew"])).toBeNull();
  });
});

describe("/stack?ids=… from Compare", () => {
  const options = [
    { id: "prog-cashout-crew", length: 2 as const },
    { id: "prog-peer-support", length: 6 as const },
    { id: "prog-night-aide", length: "job" as const },
    { id: "prog-unknown-length", length: null },
  ];

  it("the link carries the picked ids", () => {
    expect(stackHref(["prog-cashout-crew", "prog-peer-support"])).toBe("/stack?ids=prog-cashout-crew,prog-peer-support");
    expect(stackHref(["a b"])).toBe("/stack?ids=a%20b");
  });

  it("the second starts the month after the first ends, or Month 4 when that isn't known (a job, no length)", () => {
    expect(secondStart(2)).toBe(3);
    expect(secondStart(6)).toBe(7);
    expect(secondStart(11)).toBe(12);
    expect(secondStart(12)).toBe(12); // never past Year 1
    expect(secondStart(20)).toBe(12);
    expect(secondStart("job")).toBe(4);
    expect(secondStart(null)).toBe(4);
  });

  it("two picked: both load, the first from Month 1", () => {
    expect(stackFromIds(["prog-cashout-crew", "prog-peer-support"], options)).toEqual({
      kind: "pair",
      stack: { a: { programId: "prog-cashout-crew", startMonth: 1 }, b: { programId: "prog-peer-support", startMonth: 3 } },
    });
    expect(stackFromIds(["prog-night-aide", "prog-cashout-crew"], options)).toEqual({
      kind: "pair",
      stack: { a: { programId: "prog-night-aide", startMonth: 1 }, b: { programId: "prog-cashout-crew", startMonth: 4 } },
    });
  });

  it("three picked: asks them to choose two", () => {
    expect(stackFromIds(["prog-cashout-crew", "prog-peer-support", "prog-night-aide"], options)).toEqual({
      kind: "choose",
      ids: ["prog-cashout-crew", "prog-peer-support", "prog-night-aide"],
    });
  });

  it("ignores unknown, retired (not offered) and repeated ids", () => {
    expect(stackFromIds(["prog-cashout-crew", "prog-gone", "prog-cashout-crew", "prog-peer-support"], options)).toMatchObject({ kind: "pair" });
    expect(stackFromIds(["prog-cashout-crew", "prog-cashout-crew"], options)).toEqual({ kind: "none" });
    expect(stackFromIds(["prog-gone", "prog-also-gone"], options)).toEqual({ kind: "none" });
    expect(stackFromIds([], options)).toEqual({ kind: "none" });
  });
});
