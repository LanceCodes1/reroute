import { describe, it, expect } from "vitest";
import { P2_PROGRAMS, P2_REPORTS, P3_PROGRAMS, P4_PROGRAMS, SEED_PROGRAMS, SEED_REPORTS, type SeedProgram } from "@/data/seedData";
import { formatPay, type PayInfo } from "@/lib/formatPay";
import { programOutcomes } from "@/lib/programOutcomes";

const NOW = new Date("2026-11-24T00:00:00Z");
const DEMO = new Date("2026-12-18T00:00:00Z");

// Database nulls become undefined for formatPay.
function toPayInfo(p: SeedProgram): PayInfo {
  return {
    type: p.payType,
    amountCents: p.payAmountCents ?? undefined,
    maxAmountCents: p.payMaxAmountCents ?? undefined,
    period: p.payPeriod ?? undefined,
    milestones: p.payMilestones ?? undefined,
    items: p.payItems,
    extras: p.payExtras,
    conditions: p.conditionsStatus,
  };
}

// X of Y for each program, or null when the evidence must be hidden (Y < 3).
const EXPECTED: { id: string; name: string; result: { job: number; known: number } | null }[] = [
  { id: "prog-cashout-crew", name: "CashOut Crew", result: { job: 2, known: 11 } },
  { id: "prog-gold-coast-solar", name: "Gold Coast Solar Fellowship", result: { job: 8, known: 10 } },
  { id: "prog-big-rig-academy", name: "Big Rig Academy", result: { job: 6, known: 7 } },
  { id: "prog-next-level-tech", name: "Next Level Tech Fellowship", result: null },
  { id: "prog-harbor-logistics", name: "Harbor Logistics Academy", result: { job: 5, known: 9 } },
  { id: "prog-studio-crew", name: "Studio Crew Pathway", result: { job: 3, known: 8 } },
  { id: "prog-ridgeline-fire", name: "Ridgeline Fire & Trail Crew", result: { job: 6, known: 8 } },
  { id: "prog-eastside-culinary", name: "Eastside Culinary Collective", result: { job: 0, known: 5 } },
  { id: "prog-chair-ready", name: "Chair Ready Barber Apprenticeship", result: { job: 4, known: 6 } },
  { id: "prog-chw-fellowship", name: "Community Health Worker Fellowship", result: { job: 5, known: 7 } },
  // P2 (Dec 3, 2026)
  { id: "prog-greenway-landscape", name: "Greenway Landscape Crew", result: { job: 2, known: 9 } },
  { id: "prog-transit-ready", name: "Transit Ready Pathway", result: { job: 7, known: 8 } },
  { id: "prog-sparks-electrical", name: "Sparks Electrical Pre-Apprenticeship", result: null },
  { id: "prog-print-shop", name: "Print & Sign Shop Training", result: null },
  { id: "prog-coastline-hospitality", name: "Coastline Hospitality Bridge", result: { job: 4, known: 7 } },
  // Data fill (Dec 4, 2026): 4 new programs. Spec change approved by Lance.
  { id: "prog-peer-support", name: "Peer Support Specialist Scholarship", result: { job: 7, known: 8 } },
  { id: "prog-night-aide", name: "Overnight Resident Aide", result: { job: 6, known: 7 } },
  { id: "prog-studio-assistant", name: "Studio Assistant (Part-Time)", result: { job: 3, known: 4 } },
  { id: "prog-block-builders", name: "Block Builders Stipend", result: { job: 3, known: 5 } },
  // P4 (Dec 4, 2026): 6 more programs. Spec change approved by Lance.
  { id: "prog-aod-counselor", name: "AOD Counselor Training", result: { job: 3, known: 6 } },
  { id: "prog-harm-reduction", name: "Harm Reduction Specialist Training", result: { job: 2, known: 5 } },
  { id: "prog-case-management", name: "Case Management Internship", result: { job: 3, known: 5 } },
  { id: "prog-community-navigator", name: "Community Navigator Fellowship", result: { job: 4, known: 6 } },
  { id: "prog-credible-messenger", name: "Youth Mentor / Credible Messenger Training", result: { job: 3, known: 5 } },
  { id: "prog-ev-charger", name: "EV Charger Technician Apprenticeship", result: { job: 4, known: 6 } },
];

const P2_IDS = [
  "prog-greenway-landscape",
  "prog-transit-ready",
  "prog-sparks-electrical",
  "prog-print-shop",
  "prog-coastline-hospitality",
];

describe("seed data: programs", () => {
  // Count updated in the data fill (4 new) and in P4 (6 new), each with Lance's OK.
  it("1. has exactly 25 unique, active sample programs (10 original + 5 P2 + 4 data fill + 6 P4)", () => {
    expect(SEED_PROGRAMS).toHaveLength(25);
    expect(new Set(SEED_PROGRAMS.map((p) => p.id)).size).toBe(25);
    expect(new Set(SEED_PROGRAMS.map((p) => p.name)).size).toBe(25);
    expect(SEED_PROGRAMS.every((p) => p.isSample === true)).toBe(true);
    expect(SEED_PROGRAMS.every((p) => p.status === "active")).toBe(true);
  });

  it("1b. uses the agreed ids and names", () => {
    expect(SEED_PROGRAMS.map((p) => [p.id, p.name]).sort()).toEqual(
      EXPECTED.map((e) => [e.id, e.name]).sort(),
    );
  });
});

describe("seed data: reports", () => {
  it("2. has unique sample report ids that point at real programs", () => {
    const programIds = new Set(SEED_PROGRAMS.map((p) => p.id));
    expect(SEED_REPORTS.length).toBeGreaterThan(0); // guards against a vacuous pass on empty data
    expect(new Set(SEED_REPORTS.map((r) => r.id)).size).toBe(SEED_REPORTS.length);
    expect(SEED_REPORTS.every((r) => programIds.has(r.programId))).toBe(true);
    expect(SEED_REPORTS.every((r) => r.isSample === true)).toBe(true);
    expect(SEED_REPORTS.every((r) => r.reporterId === null)).toBe(true);
  });
});

describe("seed data: pay", () => {
  it("3. runs every program through formatPay; only Chair Ready Barber is Not specified", () => {
    const results = SEED_PROGRAMS.map((p) => ({ id: p.id, text: formatPay(toPayInfo(p)) }));
    expect(results).toHaveLength(25); // 25 since P4 (Lance's OK)
    expect(results.filter((r) => r.text === "Not specified").map((r) => r.id)).toEqual(["prog-chair-ready"]);
  });

  it("4. covers every pay shape", () => {
    const has = (fn: (p: SeedProgram) => boolean) => SEED_PROGRAMS.some(fn);
    expect(has((p) => p.payType === "hourly")).toBe(true);
    expect(has((p) => p.payType === "per_period" && p.payPeriod === "week")).toBe(true);
    expect(has((p) => p.payType === "per_period" && p.payPeriod === "two_weeks")).toBe(true);
    expect(has((p) => p.payType === "per_period" && p.payPeriod === "month")).toBe(true);
    expect(
      has((p) => p.payType === "total" && p.payMaxAmountCents !== null && p.payMaxAmountCents > (p.payAmountCents ?? 0)),
    ).toBe(true);
    expect(has((p) => p.payType === "milestone")).toBe(true);
    expect(has((p) => p.payType === "non_cash")).toBe(true);
    expect(has((p) => p.payType === "not_specified")).toBe(true);
  });
});

describe.each([
  ["now (2026-11-24)", NOW],
  ["demo date (2026-12-18)", DEMO],
])("seed data: outcomes at %s", (_label, when) => {
  it.each(EXPECTED)("5. $name", ({ id, result }) => {
    expect(SEED_PROGRAMS.some((p) => p.id === id)).toBe(true);
    const summary = programOutcomes(
      SEED_REPORTS.filter((r) => r.programId === id),
      when,
    );
    if (result === null) {
      expect(summary.hidden).toBe(true);
    } else {
      expect(summary.hidden).toBe(false);
      expect(summary.jobCount).toBe(result.job);
      expect(summary.knownCount).toBe(result.known);
    }
  });
});

describe("seed data: P2 additions", () => {
  const p2Ids = new Set(P2_PROGRAMS.map((p) => p.id));
  const has = (fn: (p: SeedProgram) => boolean) => P2_PROGRAMS.some(fn);

  it("6. adds exactly the 5 agreed programs, with ids and names that don't collide with the original 10", () => {
    expect(P2_PROGRAMS.map((p) => p.id).sort()).toEqual([...P2_IDS].sort());
    // "Original 10" = all seed programs minus P2, the data-fill programs and P4 (definition updated with Lance's OK).
    const laterIds = new Set([...P3_PROGRAMS, ...P4_PROGRAMS].map((p) => p.id));
    const base = SEED_PROGRAMS.filter((p) => !p2Ids.has(p.id) && !laterIds.has(p.id));
    expect(base).toHaveLength(10);
    const baseNames = new Set(base.map((p) => p.name));
    expect(P2_PROGRAMS.some((p) => baseNames.has(p.name))).toBe(false);
  });

  it("7. every P2 program is active, fictional sample data with a fresh confirmed date", () => {
    expect(P2_PROGRAMS.every((p) => p.isSample === true && p.status === "active")).toBe(true);
    expect(P2_PROGRAMS.every((p) => p.lastConfirmedAt?.toISOString() === "2026-12-03T20:00:00.000Z")).toBe(true);
  });

  it("8. every P2 program has real pay text (never Not specified)", () => {
    for (const p of P2_PROGRAMS) expect(formatPay(toPayInfo(p)), p.id).not.toBe("Not specified");
  });

  it("9. P2 mixes pay types: hourly, stipend, milestone, non-cash", () => {
    expect(has((p) => p.payType === "hourly")).toBe(true);
    expect(has((p) => p.payType === "per_period")).toBe(true);
    expect(has((p) => p.payType === "milestone")).toBe(true);
    expect(has((p) => p.payType === "non_cash")).toBe(true);
  });

  it("10. P2 mixes conditions: confirmed (with a note), reported, unknown", () => {
    expect(has((p) => p.conditionsStatus === "confirmed" && !!p.conditionsNote?.trim())).toBe(true);
    expect(has((p) => p.conditionsStatus === "reported")).toBe(true);
    expect(has((p) => p.conditionsStatus === "unknown")).toBe(true);
  });

  it("11. P2 report ids are unique, sample-only, and never point at an original program", () => {
    expect(P2_REPORTS.length).toBeGreaterThan(0);
    expect(new Set(P2_REPORTS.map((r) => r.id)).size).toBe(P2_REPORTS.length);
    expect(P2_REPORTS.every((r) => p2Ids.has(r.programId))).toBe(true);
    expect(P2_REPORTS.every((r) => r.isSample === true && r.reporterId === null && r.submitterHash === null)).toBe(true);
    const baseReportIds = new Set(SEED_REPORTS.filter((r) => !p2Ids.has(r.programId)).map((r) => r.id));
    expect(P2_REPORTS.some((r) => baseReportIds.has(r.id))).toBe(false);
  });

  it.each([
    ["now (2026-11-24)", NOW],
    ["demo date (2026-12-18)", DEMO],
  ])("12. outcome stories at %s: shown ones have at least 3 known; one hidden; one with too-early reports", (_l, when) => {
    const summaries = P2_PROGRAMS.map((p) =>
      programOutcomes(
        P2_REPORTS.filter((r) => r.programId === p.id),
        when,
      ),
    );
    for (const s of summaries) if (!s.hidden) expect(s.knownCount).toBeGreaterThanOrEqual(3);
    expect(summaries.some((s) => s.hidden)).toBe(true);
    expect(summaries.some((s) => !s.hidden)).toBe(true);
    // Too early: approved reports whose exit is under 90 days before `when` (counted for shown, present for hidden).
    const tooEarly = P2_REPORTS.filter(
      (r) => r.status === "approved" && when.getTime() - r.exitDate.getTime() < 90 * 24 * 60 * 60 * 1000,
    );
    expect(tooEarly.length).toBeGreaterThan(0);
  });

  it("13. Coastline has a pending report (test 5 checks it doesn't count: still 4 of 7)", () => {
    expect(P2_REPORTS.some((r) => r.status === "pending" && r.programId === "prog-coastline-hospitality")).toBe(true);
  });
});
