import { describe, expect, it, vi } from "vitest";
import { DEMO_LINE, DEMO_PROGRAM_IDS, DEMO_REPORT_IDS, isDemoProgram, isDemoReport } from "@/lib/demoProps";
import { reviewFlyer, type FlyerReviewDeps } from "@/lib/flyer/reviewFlyer";
import { reviewReport, type ReviewData, type ReviewDeps } from "@/lib/reports/reviewReport";
import { retireProgram, type LifecycleDeps } from "@/lib/programLifecycle";

// Demo Day props (Lance, Dec 14): the review step must still demo on prod, but approving, rejecting (or withdrawing)
// and retiring these fixed items never writes. Everything else is unchanged.
const FLYER = "cmxmb5gbl000002mfvmw3nhss";
const REPORTS = ["rep-chair-07", "rep-chair-08", "rep-coastline-10"];
const NAV = { role: "navigator" };
const ME = "user_navigator";
const NOW = new Date("2026-12-14T20:00:00Z");

function flyerDeps(caller: { userId: string; metadata: unknown } | null = { userId: ME, metadata: NAV }, submittedBy: string | null = "user_participant") {
  const db = {
    decide: vi.fn<FlyerReviewDeps["db"]["decide"]>(async () => 1),
    findStatus: vi.fn<FlyerReviewDeps["db"]["findStatus"]>(async () => ({ status: "pending", submittedBy })),
  };
  return { deps: { getCaller: async () => caller, db } as FlyerReviewDeps, db };
}
function reportDeps(caller: unknown = { userId: ME, metadata: NAV }) {
  const db = { reviewPending: vi.fn<(id: string, data: ReviewData) => Promise<number>>(async () => 1) };
  return { deps: { getCaller: async () => caller as never, db } as ReviewDeps, db };
}
function lifecycleDeps(metadata: unknown = NAV) {
  const db = {
    exists: vi.fn(async () => true),
    setStatus: vi.fn(async () => undefined),
    setConfirmedAt: vi.fn(async () => undefined),
    activateRetired: vi.fn(async () => 1),
    findStatus: vi.fn(async () => ({ status: "active", submittedBy: null })),
  };
  return { deps: { getMetadata: async () => metadata, getUserId: async () => (metadata ? ME : null), db } as LifecycleDeps, db };
}

describe("demoProps: the fixed list", () => {
  it("1. the Sunline flyer and the three pending reports, and the calm line", () => {
    expect(DEMO_PROGRAM_IDS).toEqual([FLYER]);
    expect(DEMO_REPORT_IDS).toEqual(REPORTS);
    expect(DEMO_LINE).toBe("Demo item: kept for the demo, nothing changed.");
  });

  it("2. exact matches only (spaces trimmed), never a prefix or another kind's list", () => {
    expect(isDemoProgram(FLYER)).toBe(true);
    expect(isDemoProgram(` ${FLYER} `)).toBe(true);
    expect(isDemoProgram(`${FLYER}x`)).toBe(false);
    expect(isDemoProgram("rep-chair-07")).toBe(false);
    for (const r of REPORTS) expect(isDemoReport(r)).toBe(true);
    expect(isDemoReport("rep-chair-0")).toBe(false);
    expect(isDemoReport(FLYER)).toBe(false);
    expect(isDemoProgram(undefined as unknown as string)).toBe(false);
  });
});

describe("reviewFlyer on the demo flyer", () => {
  for (const decision of ["approve", "reject"] as const) {
    it(`3. ${decision}: the demo result and no write`, async () => {
      const { deps, db } = flyerDeps();
      expect(await reviewFlyer(deps, FLYER, decision)).toEqual({ ok: false, demo: true });
      expect(db.decide).not.toHaveBeenCalled();
      expect(db.findStatus).not.toHaveBeenCalled();
    });
  }

  it("4. withdrawing your own demo flyer (reject) writes nothing either", async () => {
    const { deps, db } = flyerDeps({ userId: ME, metadata: NAV }, ME);
    expect(await reviewFlyer(deps, FLYER, "reject")).toEqual({ ok: false, demo: true });
    expect(db.decide).not.toHaveBeenCalled();
  });

  it("5. the role check still comes first: a non-navigator is refused, not told it's a demo item", async () => {
    const { deps, db } = flyerDeps({ userId: "u1", metadata: {} });
    expect(await reviewFlyer(deps, FLYER, "approve")).toEqual({ ok: false, forbidden: true });
    expect(db.decide).not.toHaveBeenCalled();
  });

  it("6. another flyer is unchanged: one write, ok", async () => {
    const { deps, db } = flyerDeps();
    expect(await reviewFlyer(deps, "prog-other", "approve")).toEqual({ ok: true, decision: "approve" });
    expect(db.decide).toHaveBeenCalledWith("prog-other", "active", ME);
  });
});

describe("reviewReport on the demo reports", () => {
  for (const id of REPORTS) {
    for (const decision of ["approved", "rejected"] as const) {
      it(`7. ${id} ${decision}: the demo result and no write`, async () => {
        const { deps, db } = reportDeps();
        expect(await reviewReport(deps, id, decision, "a reason", NOW)).toEqual({ ok: false, demo: true });
        expect(db.reviewPending).not.toHaveBeenCalled();
      });
    }
  }

  it("8. the role check still comes first", async () => {
    const { deps, db } = reportDeps(null);
    expect(await reviewReport(deps, "rep-chair-07", "approved", null, NOW)).toEqual({ ok: false, forbidden: true });
    expect(db.reviewPending).not.toHaveBeenCalled();
  });

  it("9. another report is unchanged: one write, ok", async () => {
    const { deps, db } = reportDeps();
    expect(await reviewReport(deps, "rep-other-01", "approved", null, NOW)).toEqual({ ok: true, status: "approved" });
    expect(db.reviewPending).toHaveBeenCalledTimes(1);
  });
});

describe("retireProgram on the demo flyer", () => {
  it("10. the demo result and no write", async () => {
    const { deps, db } = lifecycleDeps();
    expect(await retireProgram(deps, FLYER)).toEqual({ ok: false, demo: true });
    expect(db.setStatus).not.toHaveBeenCalled();
  });

  it("11. a non-navigator is still refused first", async () => {
    const { deps, db } = lifecycleDeps(null);
    expect(await retireProgram(deps, FLYER)).toEqual({ ok: false, forbidden: true });
    expect(db.setStatus).not.toHaveBeenCalled();
  });

  it("12. another program is unchanged: retired", async () => {
    const { deps, db } = lifecycleDeps();
    expect(await retireProgram(deps, "prog-other")).toEqual({ ok: true, id: "prog-other" });
    expect(db.setStatus).toHaveBeenCalledWith("prog-other", "retired");
  });
});
