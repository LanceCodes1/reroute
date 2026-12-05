import { describe, it, expect } from "vitest";
import { DEMO_TRIO, P3_PROGRAMS, P3_REPORTS, P4_PROGRAMS, P4_REPORTS, SEED_PROGRAMS, SEED_REPORTS, type SeedProgram } from "@/data/seedData";
import { projectPath } from "@/lib/projection/projectPath";
import { summarizePaths } from "@/lib/projection/summarizePaths";
import type { PathProjection } from "@/lib/projection/types";

// Data fill: every sample program carries fictional Path Builder inputs, so the chart draws real lines.
const NOW = new Date("2026-11-24T00:00:00Z");
const DEMO = new Date("2026-12-18T00:00:00Z");
const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

const reportsFor = (id: string) => SEED_REPORTS.filter((r) => r.programId === id);
const project = (p: SeedProgram, when: Date) => projectPath(p, reportsFor(p.id), when);
const byId = (id: string) => {
  const p = SEED_PROGRAMS.find((x) => x.id === id);
  if (!p) throw new Error(`no seed program ${id}`);
  return p;
};
const mid = (p: PathProjection, m: number) => p.months.find((x) => x.month === m)!.mid;
const programMonths = (p: SeedProgram) => (p.durationDays === null ? null : Math.ceil((p.durationDays * 12) / 365 - 1e-9));

const P3_IDS = ["prog-peer-support", "prog-night-aide", "prog-studio-assistant", "prog-block-builders"];

describe("data fill: programs", () => {
  // Count updated in P4 with Lance's OK: 15 existing + 4 (data fill) + 6 (P4).
  it("1. 25 sample programs: the 15 existing, the 4 data-fill ones, and the 6 from P4", () => {
    expect(SEED_PROGRAMS).toHaveLength(25);
    expect(P3_PROGRAMS.map((p) => p.id).sort()).toEqual([...P3_IDS].sort());
    expect(P3_PROGRAMS.every((p) => p.isSample && p.status === "active")).toBe(true);
  });

  it("2. every program has its projection inputs filled", () => {
    for (const p of SEED_PROGRAMS) {
      expect(p.pathType, p.id).not.toBeNull();
      expect(p.format, p.id).not.toBeNull();
      expect(p.hoursPerWeek !== null || p.totalHours !== null, `${p.id} hours`).toBe(true);
      expect(p.yearlyGrowthBps, p.id).not.toBeNull();
      expect(p.whatYouDo.length, `${p.id} whatYouDo`).toBeGreaterThanOrEqual(2);
      expect(p.whatYouDo.length, `${p.id} whatYouDo`).toBeLessThanOrEqual(4);
      expect(p.rules?.trim(), `${p.id} rules`).toBeTruthy();
      if (p.pathType !== "JOB") {
        expect(p.durationDays, p.id).not.toBeNull();
        expect(p.wageAfterLowCents, p.id).not.toBeNull();
        expect(p.wageAfterHighCents, p.id).not.toBeNull();
        expect(p.hoursAfterPerWeek, p.id).not.toBeNull();
      }
    }
  });

  it("3. at least one of each path type", () => {
    for (const t of ["PAID_PROGRAM", "TRAINING", "JOB"] as const) {
      expect(SEED_PROGRAMS.some((p) => p.pathType === t), t).toBe(true);
    }
  });

  it("4. about half are VERIFIED, and verifiedAt is set exactly on those", () => {
    const verified = SEED_PROGRAMS.filter((p) => p.verificationStatus === "VERIFIED");
    expect(verified.length).toBeGreaterThanOrEqual(7);
    expect(verified.length).toBeLessThanOrEqual(12);
    for (const p of SEED_PROGRAMS) expect(p.verifiedAt !== null, p.id).toBe(p.verificationStatus === "VERIFIED");
  });

  it("5. no real organization names (denylist of well-known LA reentry and workforce orgs)", () => {
    const DENY = [
      "homeboy", "chrysalis", "los angeles conservation corps", "la conservation corps", "anti-recidivism", "goodwill", "five keys", "amity",
      "center for employment opportunities", "defy ventures", "root & rebound", "worksource", "trade-tech",
      "trade tech", "la county", "los angeles county", "salvation army", "urban league", "a new way of life",
      "friends outside", "homeboy industries", "jvs", "catholic charities", "volunteers of america",
      // P4 (Lance): local colleges and programs the new job titles are modeled on.
      "loyola", "ace alliance", "east la college", "east los angeles college", "la city college",
      "los angeles city college", "anti-recidivism coalition",
      // Salvation Army "Harbor Light" recovery centers (Lance, P4); both spellings.
      "harbor light", "harborlight",
    ];
    for (const p of SEED_PROGRAMS) {
      const text = [p.name, p.orgName, p.shortDescription, p.rules, ...p.whatYouDo, p.credentialEarned]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      for (const bad of DENY) expect(text.includes(bad), `${p.id} mentions "${bad}"`).toBe(false);
    }
  });
});

describe("data fill: reports and stops", () => {
  it("6. stop fields follow the rules: left early only without a job, within the program; job ended only with a job", () => {
    for (const r of SEED_REPORTS) {
      const p = byId(r.programId);
      if (r.leftEarlyMonth !== null) {
        expect(r.jobWithin90Days, r.id).not.toBe("yes");
        expect(r.jobEndedMonth, r.id).toBeNull();
        expect(r.leftEarlyMonth, r.id).toBeGreaterThanOrEqual(1);
        expect(r.leftEarlyMonth, r.id).toBeLessThanOrEqual(programMonths(p)!);
      }
      if (r.jobEndedMonth !== null) {
        expect(r.jobWithin90Days, r.id).toBe("yes");
        expect(r.jobEndedMonth, r.id).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("7. stops appear on at least 6 programs at the demo date", () => {
    const withStops = SEED_PROGRAMS.filter((p) => project(p, DEMO).stops.some((s) => s.type !== "NO_JOB_YET"));
    expect(withStops.length).toBeGreaterThanOrEqual(6);
  });

  it("8. each new program has at least 3 approved, matured known answers, so it shows", () => {
    for (const id of P3_IDS) {
      const known = P3_REPORTS.filter(
        (r) =>
          r.programId === id &&
          r.status === "approved" &&
          r.jobWithin90Days !== "unknown" &&
          NOW.getTime() - r.exitDate.getTime() >= NINETY_DAYS_MS,
      );
      expect(known.length, id).toBeGreaterThanOrEqual(3);
      expect(project(byId(id), NOW).hidden, id).toBe(false);
    }
  });

  it("9. the new programs have the agreed shapes", () => {
    expect(byId("prog-peer-support").pathType).toBe("TRAINING");
    expect(byId("prog-night-aide").pathType).toBe("JOB");
    expect(byId("prog-night-aide").requirementTags).toContain("NIGHTS_WEEKENDS");
    expect(byId("prog-studio-assistant").pathType).toBe("JOB");
    expect(byId("prog-studio-assistant").hoursPerWeek!).toBeLessThan(20); // part-time
    const late = byId("prog-block-builders");
    expect(late.pathType).toBe("PAID_PROGRAM");
    expect(late.firstPayAfterDays!).toBeGreaterThan(30);
    const p = project(late, NOW);
    expect(mid(p, 1)).toBe(0);
    expect(mid(p, 2)!).toBeGreaterThan(0);
  });
});

describe.each([
  ["now (2026-11-24)", NOW],
  ["demo date (2026-12-18)", DEMO],
])("data fill: projections at %s", (_label, when) => {
  it("10. every sample program projects with safe numbers (integers ≥ 0 or null; low ≤ mid ≤ high)", () => {
    for (const p of SEED_PROGRAMS) {
      for (const m of project(p, when).months) {
        const vals = [m.low, m.mid, m.high];
        for (const v of vals) if (v !== null) expect(Number.isInteger(v) && v >= 0, `${p.id} month ${m.month}`).toBe(true);
        expect([0, 3], `${p.id} month ${m.month}`).toContain(vals.filter((v) => v !== null).length);
        if (m.low !== null) expect(m.low <= m.mid! && m.mid! <= m.high!, `${p.id} month ${m.month}`).toBe(true);
      }
    }
  });

  it("11. at least 12 of 19 programs are not hidden", () => {
    expect(SEED_PROGRAMS.filter((p) => !project(p, when).hidden).length).toBeGreaterThanOrEqual(12);
  });

  it("12. demo trio: a different path wins today, over Year 1, and at Year 5", () => {
    expect(DEMO_TRIO).toEqual(["prog-cashout-crew", "prog-night-aide", "prog-peer-support"]);
    const paths = DEMO_TRIO.map((id) => project(byId(id), when));
    const s = summarizePaths(paths);
    expect(s).toEqual({
      mostToday: ["prog-cashout-crew"],
      mostAtYear1: ["prog-night-aide"],
      mostAtYear5: ["prog-peer-support"],
    });
    expect(s.mostToday).not.toEqual(s.mostAtYear5);
  });

  it("13. demo trio stories: quick cash fades, the job stays steady, training starts at $0 and climbs", () => {
    const [quick, steady, training] = DEMO_TRIO.map((id) => project(byId(id), when));
    expect(mid(quick, 60)!).toBeLessThan(mid(quick, 1)!);
    const steadyYear1 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => mid(steady, m));
    expect(new Set(steadyYear1).size).toBe(1);
    expect(mid(training, 1)).toBe(0);
    expect(mid(training, 12)!).toBeGreaterThan(0);
    expect(mid(training, 60)!).toBeGreaterThan(mid(training, 12)!);
  });
});

// The demo trio's numbers are pinned: later data batches must not change them. [month, low, mid, high] at DEMO.
const TRIO_AT_DEMO: Record<string, [number, number, number, number][]> = {
  "prog-cashout-crew": [[1,334583,380208,425833],[2,281417,319792,358167],[3,45506,49299,53091],[4,45506,49299,53091],[5,45506,49299,53091],[6,45506,49299,53091],[7,45506,49299,53091],[8,45506,49299,53091],[9,45506,49299,53091],[10,45506,49299,53091],[11,45506,49299,53091],[12,45506,49299,53091],[24,46189,50038,53887],[36,46882,50789,54696],[60,48299,52324,56349]],
  "prog-night-aide": [[1,347619,347619,347619],[2,347619,347619,347619],[3,347619,347619,347619],[4,347619,347619,347619],[5,347619,347619,347619],[6,347619,347619,347619],[7,347619,347619,347619],[8,347619,347619,347619],[9,347619,347619,347619],[10,347619,347619,347619],[11,347619,347619,347619],[12,347619,347619,347619],[24,354571,354571,354571],[36,361663,361663,361663],[60,376274,376274,376274]],
  "prog-peer-support": [[1,0,0,0],[2,0,0,0],[3,0,0,0],[4,0,0,0],[5,0,0,0],[6,0,0,0],[7,365000,395417,425833],[8,365000,395417,425833],[9,365000,395417,425833],[10,365000,395417,425833],[11,365000,395417,425833],[12,365000,395417,425833],[24,383250,415187,447125],[36,402412,435947,469481],[60,443660,480631,517603]],
};

describe("demo trio numbers are pinned", () => {
  it.each(Object.keys(TRIO_AT_DEMO))("14. %s: every month's low/mid/high unchanged", (id) => {
    const p = project(byId(id), DEMO);
    expect(p.months.map((m) => [m.month, m.low, m.mid, m.high])).toEqual(TRIO_AT_DEMO[id]);
  });
});

// P4: 6 fictional orgs with real job titles, all paid programs with different shapes.
const P4 = {
  aod: "prog-aod-counselor",
  harm: "prog-harm-reduction",
  caseMgmt: "prog-case-management",
  navigator: "prog-community-navigator",
  mentor: "prog-credible-messenger",
  ev: "prog-ev-charger",
};

describe("P4 data batch", () => {
  it("15. adds the 6 agreed programs with the agreed job titles, all PAID_PROGRAM", () => {
    expect(P4_PROGRAMS.map((p) => [p.id, p.name]).sort()).toEqual(
      [
        [P4.aod, "AOD Counselor Training"],
        [P4.harm, "Harm Reduction Specialist Training"],
        [P4.caseMgmt, "Case Management Internship"],
        [P4.navigator, "Community Navigator Fellowship"],
        [P4.mentor, "Youth Mentor / Credible Messenger Training"],
        [P4.ev, "EV Charger Technician Apprenticeship"],
      ].sort(),
    );
    for (const id of Object.values(P4)) expect(byId(id).pathType, id).toBe("PAID_PROGRAM");
    const otherOrgs = new Set(SEED_PROGRAMS.filter((p) => !P4_PROGRAMS.some((q) => q.id === p.id)).map((p) => p.orgName));
    for (const p of P4_PROGRAMS) expect(otherOrgs.has(p.orgName), p.id).toBe(false);
  });

  it.each(Object.values(P4))("16. %s: 4–6 approved, matured reports mixing hired, no job yet, and left early; it shows", (id) => {
    const reports = P4_REPORTS.filter((r) => r.programId === id);
    expect(reports.length).toBeGreaterThanOrEqual(4);
    expect(reports.length).toBeLessThanOrEqual(6);
    expect(reports.every((r) => r.status === "approved" && NOW.getTime() - r.exitDate.getTime() >= NINETY_DAYS_MS)).toBe(true);
    expect(reports.some((r) => r.jobWithin90Days === "yes")).toBe(true);
    expect(reports.some((r) => r.jobWithin90Days === "no" && r.leftEarlyMonth === null)).toBe(true);
    expect(reports.some((r) => r.leftEarlyMonth !== null)).toBe(true);
    for (const when of [NOW, DEMO]) {
      const p = project(byId(id), when);
      expect(p.hidden).toBe(false);
      const types = new Set(p.stops.map((s) => s.type));
      expect(types.has("LEFT_EARLY") && types.has("NO_JOB_YET")).toBe(true);
    }
  });

  it("17. the shapes vary: lengths from a couple of weeks to a year, a part-time one, a strong after-wage", () => {
    const days = Object.values(P4).map((id) => byId(id).durationDays!);
    expect(new Set(days).size).toBe(6);
    expect(byId(P4.harm).durationDays!).toBeLessThanOrEqual(30); // short
    expect(byId(P4.aod).durationDays!).toBeGreaterThanOrEqual(150); // ~6 months
    expect(byId(P4.aod).durationDays!).toBeLessThanOrEqual(210);
    expect(byId(P4.caseMgmt).durationDays!).toBeGreaterThanOrEqual(90); // ~3–4 months
    expect(byId(P4.caseMgmt).durationDays!).toBeLessThanOrEqual(125);
    expect(byId(P4.navigator).durationDays!).toBeGreaterThanOrEqual(330); // ~12 months
    expect(byId(P4.mentor).hoursPerWeek!).toBeLessThan(20); // part-time
    const highs = Object.values(P4).map((id) => byId(id).wageAfterHighCents!);
    expect(byId(P4.ev).wageAfterHighCents!).toBe(Math.max(...highs)); // strong after-wage
    expect(byId(P4.ev).wageAfterHighCents!).toBeGreaterThanOrEqual(3500);
  });
});
