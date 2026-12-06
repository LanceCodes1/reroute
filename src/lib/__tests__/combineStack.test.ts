import { describe, it, expect } from "vitest";
import { combineStack, firstPaidLabel } from "@/lib/stack/combineStack";
import { formatMoneyCents } from "@/lib/pathChart/formatMoney";
import { PROJECTION_LABEL, PROJECTION_MONTHS, type PathProjection } from "@/lib/projection/types";
import { seedProjection } from "./ariFixtures";

// A path whose month-m values are f(m) (cents); low = mid − 100, high = mid + 100. null → unknown.
function mk(id: string, f: (m: number) => number | null, extra: Partial<PathProjection> = {}): PathProjection {
  return {
    programId: id,
    name: `Path ${id.toUpperCase()}`,
    months: PROJECTION_MONTHS.map((m) => {
      const v = f(m);
      return { month: m, low: v === null ? null : v - 100, mid: v, high: v === null ? null : v + 100 };
    }),
    stops: [],
    effort: { level: "Medium", hoursPerWeek: 25, weeks: 8 },
    verification: "VERIFIED",
    hidden: false,
    label: PROJECTION_LABEL,
    ...extra,
  };
}

// A pays 100000 + m cents in its month m; B pays 500000 + m. Distinct values make the month mapping visible.
const A = mk("a", (m) => 100000 + m);
const B = mk("b", (m) => 500000 + m);
const PATHS = [A, B];
const mids = (r: ReturnType<typeof combineStack>) => (r.ok ? r.months.map((m) => m.mid) : null);

describe("combineStack: hand-off, Year 1 only (U18, Lance OK Dec 6, 2026)", () => {
  it("1. A alone from Month 1 matches A's Year 1 months exactly (B takes over only at Month 12 here)", () => {
    const r = combineStack({ programId: "a", startMonth: 1 }, { programId: "b", startMonth: 12 }, PATHS);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.months.map((m) => m.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(r.months.slice(0, 11).map((m) => m.mid)).toEqual(A.months.slice(0, 11).map((m) => m.mid));
    expect(r.months.slice(0, 11).every((m) => m.source === "a")).toBe(true);
  });

  it("2. A starting in Month 3: Months 1–2 are $0 (not started, known), Month 3 is A's month 1", () => {
    const r = combineStack({ programId: "a", startMonth: 3 }, { programId: "b", startMonth: 12 }, PATHS);
    if (!r.ok) throw new Error("expected ok");
    expect(r.months.slice(0, 2)).toEqual([
      { month: 1, low: 0, mid: 0, high: 0, source: "none", programMonth: null },
      { month: 2, low: 0, mid: 0, high: 0, source: "none", programMonth: null },
    ]);
    expect(r.months[2]).toMatchObject({ month: 3, mid: 100001, source: "a", programMonth: 1 });
    expect(r.months[10]).toMatchObject({ month: 11, mid: 100009, source: "a", programMonth: 9 });
  });

  it("3. hand-off: from B's start month, month m is B's month (m − start + 1); A stops counting", () => {
    const r = combineStack({ programId: "a", startMonth: 2 }, { programId: "b", startMonth: 6 }, PATHS);
    if (!r.ok) throw new Error("expected ok");
    expect(mids(r)).toEqual([0, 100001, 100002, 100003, 100004, 500001, 500002, 500003, 500004, 500005, 500006, 500007]);
    expect(r.months.map((m) => m.source)).toEqual(["none", "a", "a", "a", "a", "b", "b", "b", "b", "b", "b", "b"]);
    expect(r.handOffMonth).toBe(6);
  });

  it("4. low, mid and high are each mapped the same way", () => {
    const r = combineStack({ programId: "a", startMonth: 1 }, { programId: "b", startMonth: 4 }, PATHS);
    if (!r.ok) throw new Error("expected ok");
    expect(r.months[0]).toMatchObject({ low: 100001 - 100, mid: 100001, high: 100001 + 100 });
    expect(r.months[3]).toMatchObject({ low: 500001 - 100, mid: 500001, high: 500001 + 100 });
  });

  it("5. an unknown month from the active program is unknown (null), never $0", () => {
    const gap = mk("gap", (m) => (m === 2 ? null : 200000));
    const r = combineStack({ programId: "gap", startMonth: 1 }, { programId: "b", startMonth: 5 }, [gap, B]);
    if (!r.ok) throw new Error("expected ok");
    expect(r.months[1]).toMatchObject({ month: 2, low: null, mid: null, high: null, source: "gap" });
    // B's own unknown month after the hand-off is unknown too.
    const bGap = mk("bgap", (m) => (m === 1 ? null : 300000));
    const r2 = combineStack({ programId: "a", startMonth: 1 }, { programId: "bgap", startMonth: 7 }, [A, bGap]);
    if (!r2.ok) throw new Error("expected ok");
    expect(r2.months[6].mid).toBeNull();
  });

  it("6. Year 1 total, months at $0 and first paid month: known only when every month is known", () => {
    const zeroFirst = mk("z", (m) => (m <= 2 ? 0 : 300000));
    const r = combineStack({ programId: "z", startMonth: 2 }, { programId: "b", startMonth: 10 }, [zeroFirst, B]);
    if (!r.ok) throw new Error("expected ok");
    // Month 1 not started ($0), Months 2–3 are z's $0 months, Months 4–9 pay 300000, Months 10–12 are B's 1–3.
    expect(r.zeroPayMonths).toBe(3);
    expect(r.firstPaidMonth).toBe(4);
    expect(r.year1Total).toBe(6 * 300000 + 500001 + 500002 + 500003);

    const gap = mk("gap", (m) => (m === 2 ? null : 200000));
    const r2 = combineStack({ programId: "gap", startMonth: 1 }, { programId: "b", startMonth: 5 }, [gap, B]);
    if (!r2.ok) throw new Error("expected ok");
    expect(r2).toMatchObject({ year1Total: null, zeroPayMonths: null, firstPaidMonth: null });
  });

  it("7. a retired program (all unknown) gives unknown months wherever it's the active one", () => {
    const retired = mk("r", () => null, { hidden: true, hiddenReason: "Program is retired" });
    const r = combineStack({ programId: "r", startMonth: 1 }, { programId: "b", startMonth: 4 }, [retired, B]);
    if (!r.ok) throw new Error("expected ok");
    expect(mids(r)!.slice(0, 3)).toEqual([null, null, null]);
    expect(mids(r)![3]).toBe(500001);
    expect(r.year1Total).toBeNull();
  });

  it.each([
    ["the same program twice", { programId: "a", startMonth: 1 }, { programId: "a", startMonth: 5 }, "same_program"],
    ["B starting before A", { programId: "a", startMonth: 6 }, { programId: "b", startMonth: 3 }, "b_not_after_a"],
    ["B starting the same month as A", { programId: "a", startMonth: 4 }, { programId: "b", startMonth: 4 }, "b_not_after_a"],
    ["a start month of 0", { programId: "a", startMonth: 0 }, { programId: "b", startMonth: 5 }, "bad_start"],
    ["a start month of 13", { programId: "a", startMonth: 1 }, { programId: "b", startMonth: 13 }, "bad_start"],
    ["a fractional start month", { programId: "a", startMonth: 1.5 }, { programId: "b", startMonth: 5 }, "bad_start"],
    ["a NaN start month", { programId: "a", startMonth: Number.NaN }, { programId: "b", startMonth: 5 }, "bad_start"],
    ["a program that isn't in the list", { programId: "a", startMonth: 1 }, { programId: "nope", startMonth: 5 }, "unknown_program"],
  ])("8. rejects %s", (_w, a, b, reason) => {
    expect(combineStack(a, b, PATHS)).toEqual({ ok: false, reason });
  });

  it("9. seed check: CashOut Crew from Month 1, then Overnight Resident Aide from Month 3; label on the result", () => {
    const ids = ["prog-cashout-crew", "prog-night-aide"];
    const paths = seedProjection(ids).paths;
    const r = combineStack({ programId: ids[0], startMonth: 1 }, { programId: ids[1], startMonth: 3 }, paths);
    if (!r.ok) throw new Error("expected ok");
    // Hand-checked against the long-view values: CashOut pays $3,802 in its Month 1; Night Aide $3,476/month from its Month 1.
    expect(formatMoneyCents(r.months[0].mid)).toBe("$3,802");
    expect(formatMoneyCents(r.months[2].mid)).toBe("$3,476");
    expect(formatMoneyCents(r.months[11].mid)).toBe("$3,476");
    expect(r.months.map((m) => m.source)).toEqual([ids[0], ids[0], ...Array(10).fill(ids[1])]);
    expect(r.months[11].programMonth).toBe(10);
    expect(r.label).toBe(PROJECTION_LABEL);
    expect(r.handOffMonth).toBe(3);
  });

  // Review M1 (Lance OK, Dec 6, 2026): a known all-$0 Year 1 is a fact, not "not enough info".
  it("10. every Year 1 month a known $0: first paid month is 'none' (shown as 'None in Year 1')", () => {
    const zero = mk("z0", () => 0);
    const zero2 = mk("z1", () => 0);
    const r = combineStack({ programId: "z0", startMonth: 11 }, { programId: "z1", startMonth: 12 }, [zero, zero2]);
    if (!r.ok) throw new Error("expected ok");
    expect(r).toMatchObject({ year1Total: 0, zeroPayMonths: 12, firstPaidMonth: "none" });
    expect(firstPaidLabel(r.firstPaidMonth)).toBe("None in Year 1");
  });

  it("11. unknown months still give 'Not enough info'; a paid month gives 'Month N'", () => {
    const gap = mk("gap", (m) => (m === 2 ? null : 0));
    const r = combineStack({ programId: "gap", startMonth: 1 }, { programId: "b", startMonth: 5 }, [gap, B]);
    if (!r.ok) throw new Error("expected ok");
    expect(r.firstPaidMonth).toBeNull();
    expect(firstPaidLabel(r.firstPaidMonth)).toBe("Not enough info");
    expect(firstPaidLabel(4)).toBe("Month 4");
  });
});
