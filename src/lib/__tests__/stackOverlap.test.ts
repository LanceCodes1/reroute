import { describe, expect, it } from "vitest";
import { combineStack } from "@/lib/stack/combineStack";
import { programLengthMonths } from "@/lib/projection/programLength";
import { PROJECTION_LABEL, PROJECTION_MONTHS, type PathProjection } from "@/lib/projection/types";
import { seedProjection } from "./ariFixtures";
import { SEED_PROGRAMS } from "@/data/seedData";

// U46 real stacking (Lance, Dec 8): from B's start month, while A is still inside its own program length, A's program
// pay is added to B's. Only A's in-program pay; never A's after-program job projection. Same low/mid/high rule.
function mk(id: string, f: (m: number) => number | null): PathProjection {
  return {
    programId: id,
    name: id,
    months: PROJECTION_MONTHS.map((m) => {
      const v = f(m);
      return { month: m, low: v === null ? null : v - 100, mid: v, high: v === null ? null : v + 100 };
    }),
    stops: [],
    effort: { level: "Medium", hoursPerWeek: 25, weeks: 8 },
    verification: "VERIFIED",
    hidden: false,
    label: PROJECTION_LABEL,
  };
}
// A: program months 1–3 pay 100000 + m; after its program (month 4+) a "job projection" of 900000 + m that must
// never be added to B. B pays 500000 + m.
const A = mk("a", (m) => (m <= 3 ? 100000 + m : 900000 + m));
const B = mk("b", (m) => 500000 + m);
const PATHS = [A, B];
const LEN = { a: 3, b: 6 };
const run = (aStart: number, bStart: number, lengths: Record<string, number | "job" | null> = LEN, paths = PATHS) => {
  const r = combineStack({ programId: paths[0].programId, startMonth: aStart }, { programId: paths[1].programId, startMonth: bStart }, paths, lengths);
  if (!r.ok) throw new Error(`expected ok, got ${r.reason}`);
  return r;
};

describe("combineStack with program lengths: overlap adds A's program pay to B's", () => {
  it("no overlap: exactly today's hand-off numbers (A ends before B starts)", () => {
    const withLengths = run(1, 4);
    const today = combineStack({ programId: "a", startMonth: 1 }, { programId: "b", startMonth: 4 }, PATHS);
    if (!today.ok) throw new Error("expected ok");
    expect(withLengths.months.map((m) => [m.low, m.mid, m.high, m.source, m.programMonth])).toEqual(
      today.months.map((m) => [m.low, m.mid, m.high, m.source, m.programMonth]),
    );
    expect([withLengths.year1Total, withLengths.zeroPayMonths, withLengths.firstPaidMonth]).toEqual([today.year1Total, today.zeroPayMonths, today.firstPaidMonth]);
    expect(withLengths.overlap).toBeNull();
    expect(withLengths.months.every((m) => m.alsoFrom === undefined)).toBe(true);
  });

  it("one month of overlap: A's last program month is added to B's first", () => {
    const r = run(1, 3); // A runs Months 1–3, B from Month 3
    expect(r.months[2]).toMatchObject({ month: 3, mid: 100003 + 500001, low: 100003 - 100 + 500001 - 100, high: 100003 + 100 + 500001 + 100, source: "b", programMonth: 1 });
    expect(r.months[2].alsoFrom).toEqual({ programId: "a", programMonth: 3 });
    expect(r.overlap).toEqual({ from: 3, to: 3 });
    expect(r.months[3]).toMatchObject({ month: 4, mid: 500002, source: "b" }); // A's job projection (900004) never added
    expect(r.months[3].alsoFrom).toBeUndefined();
  });

  it("several months of overlap", () => {
    const r = run(2, 3); // A runs Months 2–4 (its months 1–3), B from Month 3
    expect(r.months.map((m) => m.mid)).toEqual([
      0, 100001, 100002 + 500001, 100003 + 500002, 500003, 500004, 500005, 500006, 500007, 500008, 500009, 500010,
    ]);
    expect(r.overlap).toEqual({ from: 3, to: 4 });
    expect(r.aEnds).toEqual({ kind: "program", month: 4 });
    expect(r.bEnds).toEqual({ kind: "program", month: 8 });
  });

  it("A ending partway through a month: its last (partial) program month still counts, nothing after", () => {
    const partial = mk("p", (m) => (m === 1 ? 300000 : m === 2 ? 120000 : 999999)); // 45 days: a full month, then a part
    const len = programLengthMonths({ pathType: "PAID_PROGRAM", durationDays: 45 });
    expect(len).toBe(2);
    const r = run(1, 2, { p: len, b: 6 }, [partial, B]);
    expect(r.months.slice(0, 3).map((m) => m.mid)).toEqual([300000, 120000 + 500001, 500002]);
  });

  it("A is an ongoing job: today's hand-off, and it says so", () => {
    const r = run(1, 3, { a: "job", b: 6 });
    expect(r.months.map((m) => m.mid).slice(0, 4)).toEqual([100001, 100002, 500001, 500002]);
    expect(r.overlap).toBeNull();
    expect(r.aEnds).toEqual({ kind: "job" });
    expect(r.note).toBe("Reroute counts the first one's pay until the second starts.");
  });

  it("A's length is unknown: today's hand-off, and it says so", () => {
    const cases: Record<string, number | "job" | null>[] = [{ a: null, b: 6 }, { b: 6 }];
    for (const lengths of cases) {
      const r = run(1, 3, lengths);
      expect(r.months[2].mid).toBe(500001);
      expect(r.aEnds).toEqual({ kind: "unknown" });
      expect(r.note).toBe("Reroute counts the first one's pay until the second starts.");
    }
    expect(run(1, 3).note).toBeNull(); // known length: no note
  });

  it("unknown pay stays unknown: an overlap month with either side unknown is unknown, and totals are unknown", () => {
    const aGap = mk("a", (m) => (m === 3 ? null : m <= 3 ? 100000 + m : 900000));
    const r = run(1, 3, LEN, [aGap, B]);
    expect(r.months[2]).toMatchObject({ low: null, mid: null, high: null });
    expect(r.year1Total).toBeNull();
    const bGap = mk("b", (m) => (m === 1 ? null : 500000 + m));
    const r2 = run(1, 3, LEN, [A, bGap]);
    expect(r2.months[2].mid).toBeNull();
  });

  it("$0 training as A: adds $0, so overlap months show just B's pay (and still name both)", () => {
    const training = mk("t", (m) => (m <= 3 ? 0 : 400000));
    const r = run(1, 2, { t: 3, b: 6 }, [training, B]);
    expect(r.months.slice(0, 4).map((m) => m.mid)).toEqual([0, 500001, 500002, 500003]);
    expect(r.months[1].alsoFrom).toEqual({ programId: "t", programMonth: 2 });
  });

  it("low, mid and high are each added the same way", () => {
    const r = run(1, 2);
    expect(r.months[1]).toMatchObject({ low: 100002 - 100 + 500001 - 100, mid: 100002 + 500001, high: 100002 + 100 + 500001 + 100 });
  });

  it("totals: Year 1 total, months at $0 and first paid month include the added pay", () => {
    const r = run(1, 2);
    const expected = [100001, 100002 + 500001, 100003 + 500002, ...[3, 4, 5, 6, 7, 8, 9, 10, 11].map((k) => 500000 + k)];
    expect(r.months.map((m) => m.mid)).toEqual(expected);
    expect(r.year1Total).toBe(expected.reduce((s, v) => s + v, 0));
    expect(r.zeroPayMonths).toBe(0);
    expect(r.firstPaidMonth).toBe(1);
  });

  it("B still has to start after A; the other rejections are unchanged", () => {
    expect(combineStack({ programId: "a", startMonth: 3 }, { programId: "b", startMonth: 3 }, PATHS, LEN)).toEqual({ ok: false, reason: "b_not_after_a" });
    expect(combineStack({ programId: "a", startMonth: 1 }, { programId: "a", startMonth: 3 }, PATHS, LEN)).toEqual({ ok: false, reason: "same_program" });
  });

  it("A running past Month 12 overlaps through Month 12 only", () => {
    const long = mk("l", () => 100000);
    const r = run(1, 11, { l: 14, b: 6 }, [long, B]);
    expect(r.overlap).toEqual({ from: 11, to: 12 });
    expect(r.aEnds).toEqual({ kind: "program", month: 14 });
    expect(r.months.slice(10).map((m) => m.mid)).toEqual([100000 + 500001, 100000 + 500002]);
  });
});

describe("the example: CashOut Crew from Month 1, Peer Support Specialist Scholarship from Month 2 (seed data)", () => {
  const ids = ["prog-cashout-crew", "prog-peer-support"];
  const { paths } = seedProjection(ids);
  const lengths = Object.fromEntries(ids.map((id) => [id, programLengthMonths(SEED_PROGRAMS.find((p) => p.id === id)!)]));
  const r = combineStack({ programId: ids[0], startMonth: 1 }, { programId: ids[1], startMonth: 2 }, paths, lengths);
  if (!r.ok) throw new Error("expected ok");
  const cash = paths[0].months;
  const peer = paths[1].months;

  it("CashOut Crew ends in Month 2, Peer Support (6 months of training) in Month 7; they overlap in Month 2 only", () => {
    expect(lengths).toEqual({ "prog-cashout-crew": 2, "prog-peer-support": 6 });
    expect(r.aEnds).toEqual({ kind: "program", month: 2 });
    expect(r.bEnds).toEqual({ kind: "program", month: 7 });
    expect(r.overlap).toEqual({ from: 2, to: 2 });
  });

  it("Month 1 is CashOut's month 1; Month 2 adds CashOut's month 2 to Peer Support's $0 month 1; Months 3–7 are $0 training", () => {
    expect(r.months[0].mid).toBe(cash[0].mid);
    expect(r.months[1].mid).toBe(cash[1].mid! + peer[0].mid!);
    expect(peer[0].mid).toBe(0);
    expect(r.months.slice(2, 7).map((m) => m.mid)).toEqual([0, 0, 0, 0, 0]);
  });

  it("Months 8–12 are Peer Support's after-training projection (its months 7–11), never CashOut's job projection", () => {
    expect(r.months.slice(7).map((m) => m.mid)).toEqual(peer.slice(6, 11).map((m) => m.mid));
    expect(r.months.slice(7).every((m) => m.alsoFrom === undefined)).toBe(true);
  });
});
