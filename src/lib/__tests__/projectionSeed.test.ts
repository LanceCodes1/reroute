import { describe, it, expect } from "vitest";
import { DEMO_TRIO, P3_PROGRAMS, P3_REPORTS, SEED_PROGRAMS, SEED_REPORTS, type SeedProgram } from "@/data/seedData";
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

const P3_IDS = ["prog-pathway-counselor", "prog-night-aide", "prog-studio-assistant", "prog-block-builders"];

describe("data fill: programs", () => {
  it("1. 19 sample programs: the 15 existing plus the 4 agreed new ones", () => {
    expect(SEED_PROGRAMS).toHaveLength(19);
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
    expect(byId("prog-pathway-counselor").pathType).toBe("TRAINING");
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
    expect(DEMO_TRIO).toEqual(["prog-cashout-crew", "prog-night-aide", "prog-pathway-counselor"]);
    const paths = DEMO_TRIO.map((id) => project(byId(id), when));
    const s = summarizePaths(paths);
    expect(s).toEqual({
      mostToday: ["prog-cashout-crew"],
      mostAtYear1: ["prog-night-aide"],
      mostAtYear5: ["prog-pathway-counselor"],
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
