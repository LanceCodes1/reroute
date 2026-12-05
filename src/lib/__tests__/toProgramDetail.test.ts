import { describe, it, expect } from "vitest";
import { P2_PROGRAMS, P3_PROGRAMS, P4_PROGRAMS, SEED_PROGRAMS, SEED_REPORTS, type SeedProgram } from "@/data/seedData";
import { toProgramDetail, type ProgramDetail } from "@/lib/toProgramDetail";
import type { ProgramCardReport } from "@/lib/toProgramCard";

const NOW = new Date("2026-12-18T00:00:00Z");
const DAY_MS = 24 * 60 * 60 * 1000;

function program(id: string): SeedProgram {
  const found = SEED_PROGRAMS.find((p) => p.id === id);
  if (!found) throw new Error(`missing seed program ${id}`);
  return found;
}

function reportsFor(id: string): ProgramCardReport[] {
  return SEED_REPORTS.filter((r) => r.programId === id);
}

function detail(id: string): ProgramDetail {
  return toProgramDetail(program(id), reportsFor(id), NOW);
}

describe("toProgramDetail: seed programs", () => {
  it("1. CashOut Crew: confirmed conditions, shown 2 of 11", () => {
    const d = detail("prog-cashout-crew");
    expect(d.payText).toBe("$22–$28/hr (conditions apply)");
    expect(d.conditions).toEqual({
      kind: "confirmed",
      note: "Top rate requires perfect weekly attendance",
    });
    expect(d.outcome).toEqual({
      kind: "shown",
      jobCount: 2,
      knownCount: 11,
      unknownCount: 0,
      tooEarlyCount: 0,
      verification: { selfReported: 11, navigatorVerified: 0, orgConfirmed: 0 },
      latestExit: "Jul 2026",
    });
  });

  it("2. Gold Coast Solar Fellowship: unknown conditions, shown 8 of 10", () => {
    const d = detail("prog-gold-coast-solar");
    expect(d.payText).toBe("$25/hr");
    expect(d.conditions).toEqual({ kind: "unknown" });
    expect(d.outcome).toMatchObject({
      kind: "shown",
      jobCount: 8,
      knownCount: 10,
      verification: { selfReported: 6, navigatorVerified: 4, orgConfirmed: 0 },
      latestExit: "Jul 2026",
    });
  });

  it("3. Studio Crew Pathway: reported conditions, shown 3 of 8, 1 unknown", () => {
    const d = detail("prog-studio-crew");
    expect(d.conditions).toEqual({ kind: "reported" });
    expect(d.outcome).toMatchObject({ kind: "shown", jobCount: 3, knownCount: 8, unknownCount: 1 });
  });

  it("4. Community Health Worker Fellowship: shown 5 of 7, 3 unknown, all navigator-verified", () => {
    const d = detail("prog-chw-fellowship");
    expect(d.outcome).toMatchObject({
      kind: "shown",
      jobCount: 5,
      knownCount: 7,
      unknownCount: 3,
      verification: { selfReported: 0, navigatorVerified: 7, orgConfirmed: 0 },
    });
  });

  it("5. Ridgeline Fire: range-free pay with extra, all org-confirmed", () => {
    const d = detail("prog-ridgeline-fire");
    expect(d.payText).toBe("$1,200 every 2 weeks + lunch");
    expect(d.outcome).toMatchObject({
      kind: "shown",
      verification: { selfReported: 0, navigatorVerified: 0, orgConfirmed: 8 },
    });
  });

  it("6. Next Level Tech Fellowship: pay with laptop, hidden", () => {
    const d = detail("prog-next-level-tech");
    expect(d.payText).toBe("$2,500/month + laptop");
    expect(d.outcome).toEqual({ kind: "hidden" });
  });

  it("7. Chair Ready Barber: not specified, pending and rejected ignored, shown 4 of 6", () => {
    const d = detail("prog-chair-ready");
    expect(d.payText).toBe("Not specified");
    expect(d.outcome).toMatchObject({ kind: "shown", jobCount: 4, knownCount: 6 });
  });

  // Narrowed in P2 with Lance's OK: the original 10 were confirmed Nov 1; the 5 P2 programs were added Dec 3.
  // Extended in the data fill (Dec 4, 2026) with Lance's OK: the 4 new programs were added and confirmed Dec 4.
  // Extended again in P4 with Lance's OK: the 6 P4 programs were also added and confirmed Dec 4.
  it("12. the original 10 show last confirmed Nov 1, 2026; P2 shows Dec 3; the data-fill 4 and P4 show Dec 4", () => {
    const p2 = new Set(P2_PROGRAMS.map((p) => p.id));
    const p3 = new Set([...P3_PROGRAMS, ...P4_PROGRAMS].map((p) => p.id));
    const original = SEED_PROGRAMS.filter((p) => !p2.has(p.id) && !p3.has(p.id));
    expect(original).toHaveLength(10);
    for (const p of original) {
      expect(toProgramDetail(p, reportsFor(p.id), NOW).lastConfirmed, p.id).toBe("Nov 1, 2026");
    }
    expect(P2_PROGRAMS).toHaveLength(5);
    for (const p of P2_PROGRAMS) {
      expect(toProgramDetail(p, reportsFor(p.id), NOW).lastConfirmed, p.id).toBe("Dec 3, 2026");
    }
    expect(P3_PROGRAMS).toHaveLength(4);
    expect(P4_PROGRAMS).toHaveLength(6);
    for (const p of [...P3_PROGRAMS, ...P4_PROGRAMS]) {
      expect(toProgramDetail(p, reportsFor(p.id), NOW).lastConfirmed, p.id).toBe("Dec 4, 2026");
    }
  });

  it("13. output has exactly the 11 keys and no score, rank, best, or percent", () => {
    const keys = [
      "area",
      "conditions",
      "duration",
      "id",
      "infoUrl",
      "lastConfirmed",
      "name",
      "orgName",
      "outcome",
      "payText",
      "shortDescription",
    ];
    for (const p of SEED_PROGRAMS) {
      const d = toProgramDetail(p, reportsFor(p.id), NOW);
      expect(Object.keys(d).sort()).toEqual(keys);
      const text = JSON.stringify(d).toLowerCase();
      for (const banned of ["score", "rank", "best", "%"]) {
        expect(text).not.toContain(banned);
      }
    }
  });
});

describe("toProgramDetail: synthetic and edge cases", () => {
  const base = program("prog-gold-coast-solar");

  it("8. too-early reports are counted separately, not as known", () => {
    const matured = (day: number) => ({
      ...reportsFor("prog-gold-coast-solar")[0],
      exitDate: new Date(Date.UTC(2026, 5, day)),
      jobWithin90Days: "yes" as const,
      status: "approved" as const,
    });
    const early = (offsetDays: number) => ({
      ...matured(1),
      exitDate: new Date(NOW.getTime() - offsetDays * DAY_MS),
    });
    const reports = [matured(1), matured(2), matured(3), early(30), early(30)];
    const d = toProgramDetail(base, reports, NOW);
    expect(d.outcome).toMatchObject({ kind: "shown", jobCount: 3, knownCount: 3, tooEarlyCount: 2 });
  });

  it("9. invalid exitDate gives an error outcome; pay and conditions still present", () => {
    const bad = { ...reportsFor("prog-gold-coast-solar")[0], exitDate: new Date("not a date") };
    let d: ProgramDetail | undefined;
    expect(() => {
      d = toProgramDetail(base, [bad], NOW);
    }).not.toThrow();
    expect(d?.outcome).toEqual({ kind: "error" });
    expect(d?.payText).toBe("$25/hr");
    expect(d?.conditions).toEqual({ kind: "unknown" });
  });

  it("10. missing fields become Not listed or null", () => {
    expect(toProgramDetail({ ...base, duration: null }, [], NOW).duration).toBe("Not listed");
    expect(toProgramDetail({ ...base, duration: "  " }, [], NOW).duration).toBe("Not listed");
    expect(toProgramDetail({ ...base, area: "  " }, [], NOW).area).toBe("Not listed");
    const bare = toProgramDetail(
      { ...base, shortDescription: null, infoUrl: null, lastConfirmedAt: null },
      [],
      NOW,
    );
    expect(bare.shortDescription).toBeNull();
    expect(bare.infoUrl).toBeNull();
    expect(bare.lastConfirmed).toBeNull();
  });

  it("11. confirmed conditions with no note keep a null note", () => {
    const d = toProgramDetail({ ...base, conditionsStatus: "confirmed", conditionsNote: null }, [], NOW);
    expect(d.conditions).toEqual({ kind: "confirmed", note: null });
  });

  it("14. confirmed conditions with a blank note become a null note", () => {
    const d = toProgramDetail({ ...base, conditionsStatus: "confirmed", conditionsNote: "  " }, [], NOW);
    expect(d.conditions).toEqual({ kind: "confirmed", note: null });
  });
});
