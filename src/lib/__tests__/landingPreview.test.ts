import { describe, expect, it } from "vitest";
import { DEMO_TRIO, SEED_PROGRAMS, SEED_REPORTS } from "@/data/seedData";
import { PREVIEW_AS_OF, landingPreview } from "@/lib/landingPreview";
import { toProgramCard } from "@/lib/toProgramCard";

// U37: the landing's compare preview shows the demo trio's existing sample numbers. Code owns the facts:
// pay comes from formatPay and outcomes from programOutcomes (through toProgramCard), never typed in.
describe("landingPreview", () => {
  const now = new Date("2026-12-07T20:00:00Z");
  const cards = landingPreview(SEED_PROGRAMS, SEED_REPORTS, now);

  it("is the demo trio, in the example comparison's order", () => {
    expect(cards.map((c) => c.id)).toEqual(DEMO_TRIO);
  });

  it("every number comes from the same code as the program cards", () => {
    for (const card of cards) {
      const program = SEED_PROGRAMS.find((p) => p.id === card.id)!;
      const expected = toProgramCard(program, SEED_REPORTS.filter((r) => r.programId === card.id), now);
      expect(card).toEqual(expected);
    }
  });

  it("today's sample numbers (the same as Programs on production, Dec 7)", () => {
    expect(cards.map((c) => [c.name, c.payText, c.outcome])).toEqual([
      ["CashOut Crew", "$22–$28/hr (conditions apply)", { kind: "shown", jobCount: 2, knownCount: 11 }],
      ["Overnight Resident Aide", "$20/hr", { kind: "shown", jobCount: 6, knownCount: 7 }],
      ["Peer Support Specialist Scholarship", "No cash — Tuition covered", { kind: "shown", jobCount: 7, knownCount: 8 }],
    ]);
  });

  it("only counts that program's own reports, and only approved ones (a pending report changes nothing)", () => {
    const pending = { ...SEED_REPORTS.find((r) => r.programId === "prog-night-aide")!, id: "extra", status: "pending" as const };
    expect(landingPreview(SEED_PROGRAMS, [...SEED_REPORTS, pending], now)).toEqual(cards);
  });

  it("skips a missing or retired program instead of inventing one", () => {
    const without = SEED_PROGRAMS.filter((p) => p.id !== "prog-night-aide");
    expect(landingPreview(without, SEED_REPORTS, now).map((c) => c.id)).toEqual(["prog-cashout-crew", "prog-peer-support"]);
    const retired = SEED_PROGRAMS.map((p) => (p.id === "prog-peer-support" ? { ...p, status: "retired" as const } : p));
    expect(landingPreview(retired, SEED_REPORTS, now).map((c) => c.id)).toEqual(["prog-cashout-crew", "prog-night-aide"]);
  });

  it("the static page's fixed date gives the same counts as any later date (no exits recent enough to still be maturing)", () => {
    const fixed = landingPreview(SEED_PROGRAMS, SEED_REPORTS, PREVIEW_AS_OF);
    for (const later of ["2026-12-14", "2027-06-01", "2030-01-01"]) {
      expect(landingPreview(SEED_PROGRAMS, SEED_REPORTS, new Date(later)), later).toEqual(fixed);
    }
  });
});
