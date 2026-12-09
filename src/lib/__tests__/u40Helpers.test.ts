import { describe, expect, it } from "vitest";
import { programLinks } from "@/lib/routes/programLinks";
import { payerSpans } from "@/lib/stack/payerSpans";

// U40: display helpers only (no math, data or storage changes).
describe("programLinks", () => {
  const names = { "prog-cashout-crew": "CashOut Crew", "prog-ridgeline-fire": "Ridgeline Fire & Trail Crew" };

  it("links a program that exists in the app to its own page", () => {
    expect(programLinks(["prog-cashout-crew"], names)).toEqual([{ id: "prog-cashout-crew", name: "CashOut Crew", href: "/programs/prog-cashout-crew" }]);
  });

  it("keeps the route's order and handles two programs in one month", () => {
    expect(programLinks(["prog-cashout-crew", "prog-ridgeline-fire"], names).map((l) => l.name)).toEqual(["CashOut Crew", "Ridgeline Fire & Trail Crew"]);
  });

  it("never invents a link: an unknown (or retired, so left out of names) program shows its id as plain text", () => {
    expect(programLinks(["prog-gone"], names)).toEqual([{ id: "prog-gone", name: "prog-gone", href: null }]);
  });

  it("a program the app no longer shows (retired) keeps its name, with no link", () => {
    expect(programLinks(["prog-cashout-crew"], names, new Set(["prog-ridgeline-fire"]))).toEqual([{ id: "prog-cashout-crew", name: "CashOut Crew", href: null }]);
  });

  it("no programs: nothing", () => {
    expect(programLinks([], names)).toEqual([]);
  });

  it("encodes the id in the address", () => {
    expect(programLinks(["a b"], { "a b": "Odd" })[0].href).toBe("/programs/a%20b");
  });
});

describe("payerSpans", () => {
  const m = (month: number, source: string) => ({ month, source });

  it("groups the year into who pays, in order: not started, then the first program, then the second", () => {
    const months = [m(1, "none"), m(2, "none"), m(3, "a"), m(4, "a"), m(5, "b"), m(6, "b"), m(7, "b")];
    expect(payerSpans(months)).toEqual([
      { source: "none", from: 1, to: 2, count: 2 },
      { source: "a", from: 3, to: 4, count: 2 },
      { source: "b", from: 5, to: 7, count: 3 },
    ]);
  });

  it("starting in Month 1 has no 'not started' span", () => {
    expect(payerSpans([m(1, "a"), m(2, "b")]).map((s) => s.source)).toEqual(["a", "b"]);
  });

  it("sorts by month first, and covers every month exactly once", () => {
    const spans = payerSpans([m(3, "b"), m(1, "a"), m(2, "a")]);
    expect(spans).toEqual([
      { source: "a", from: 1, to: 2, count: 2 },
      { source: "b", from: 3, to: 3, count: 1 },
    ]);
    expect(spans.reduce((n, s) => n + s.count, 0)).toBe(3);
  });

  // U46: an overlap month (A's program pay added to B's) is its own run, naming both programs.
  it("overlap months are their own run and name both programs", () => {
    const months = [m(1, "a"), { month: 2, source: "b", alsoFrom: { programId: "a" } }, m(3, "b"), m(4, "b")];
    expect(payerSpans(months)).toEqual([
      { source: "a", from: 1, to: 1, count: 1 },
      { source: "b", from: 2, to: 2, count: 1, also: "a" },
      { source: "b", from: 3, to: 4, count: 2 },
    ]);
  });

  it("no months: no spans", () => {
    expect(payerSpans([])).toEqual([]);
  });
});
