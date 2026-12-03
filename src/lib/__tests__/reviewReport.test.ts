import { describe, it, expect, vi } from "vitest";
import { reviewReport, type ReviewData, type ReviewDeps } from "@/lib/reports/reviewReport";

const NOW = new Date("2026-12-02T19:00:00Z");
const NAV = { userId: "user_nav", metadata: { role: "navigator" } };

// Stand-in for Clerk + DB: `pending` is whether the report is still pending.
function makeDeps(caller: unknown, pending = true) {
  const db = { reviewPending: vi.fn<(id: string, data: ReviewData) => Promise<number>>(async () => (pending ? 1 : 0)) };
  const getCaller = typeof caller === "function" ? (caller as ReviewDeps["getCaller"]) : async () => caller as never;
  const deps: ReviewDeps = { getCaller, db };
  return { deps, db };
}

describe("reviewReport: navigator role checked first", () => {
  it.each([
    ["signed out", null],
    ["no role", { userId: "u1", metadata: {} }],
    ["wrong role", { userId: "u1", metadata: { role: "admin" } }],
    ["role in an array", { userId: "u1", metadata: [{ role: "navigator" }] }],
    ["metadata missing", { userId: "u1", metadata: null }],
  ])("1. %s is forbidden and the DB is never touched", async (_l, caller) => {
    const { deps, db } = makeDeps(caller);
    expect(await reviewReport(deps, "rep_1", "approved", null, NOW)).toEqual({ ok: false, forbidden: true });
    expect(db.reviewPending).not.toHaveBeenCalled();
  });

  it("2. Clerk throwing is treated as forbidden", async () => {
    const { deps, db } = makeDeps(async () => {
      throw new Error("clerk down");
    });
    expect(await reviewReport(deps, "rep_1", "approved", null, NOW)).toEqual({ ok: false, forbidden: true });
    expect(db.reviewPending).not.toHaveBeenCalled();
  });

  it("3. a non-navigator with a bad decision still gets forbidden, not a validation error", async () => {
    const { deps } = makeDeps({ userId: "u1", metadata: {} });
    expect(await reviewReport(deps, "rep_1", "bogus", "x".repeat(900), NOW)).toEqual({ ok: false, forbidden: true });
  });

  it("4. a navigator with an empty userId is forbidden (no reviewer to record)", async () => {
    const { deps, db } = makeDeps({ userId: "", metadata: { role: "navigator" } });
    expect(await reviewReport(deps, "rep_1", "approved", null, NOW)).toEqual({ ok: false, forbidden: true });
    expect(db.reviewPending).not.toHaveBeenCalled();
  });
});

describe("reviewReport: approve / reject", () => {
  it("5. approve stores status, time, reviewer, and no reason", async () => {
    const { deps, db } = makeDeps(NAV);
    expect(await reviewReport(deps, "rep_1", "approved", null, NOW)).toEqual({ ok: true, status: "approved" });
    expect(db.reviewPending).toHaveBeenCalledWith("rep_1", {
      status: "approved",
      reviewedAt: NOW,
      reviewedBy: "user_nav",
      rejectionReason: null,
    });
  });

  it("6. approve drops any reason that was sent", async () => {
    const { deps, db } = makeDeps(NAV);
    await reviewReport(deps, "rep_1", "approved", "looks fine", NOW);
    expect(db.reviewPending.mock.calls[0][1].rejectionReason).toBeNull();
  });

  it("7. reject stores the trimmed reason", async () => {
    const { deps, db } = makeDeps(NAV);
    expect(await reviewReport(deps, "rep_1", "rejected", "  Duplicate of an earlier report  ", NOW)).toEqual({
      ok: true,
      status: "rejected",
    });
    expect(db.reviewPending).toHaveBeenCalledWith("rep_1", {
      status: "rejected",
      reviewedAt: NOW,
      reviewedBy: "user_nav",
      rejectionReason: "Duplicate of an earlier report",
    });
  });

  it.each([null, undefined, "", "   "])("8. reject with no reason (%s) stores null", async (reason) => {
    const { deps, db } = makeDeps(NAV);
    expect(await reviewReport(deps, "rep_1", "rejected", reason, NOW)).toMatchObject({ ok: true });
    expect(db.reviewPending.mock.calls[0][1].rejectionReason).toBeNull();
  });

  it("9. a 500-char reason is allowed; 501 is an error with no DB call", async () => {
    const a = makeDeps(NAV);
    expect(await reviewReport(a.deps, "rep_1", "rejected", "x".repeat(500), NOW)).toMatchObject({ ok: true });
    const b = makeDeps(NAV);
    expect(await reviewReport(b.deps, "rep_1", "rejected", "x".repeat(501), NOW)).toEqual({ ok: false, error: "reason" });
    expect(b.db.reviewPending).not.toHaveBeenCalled();
  });

  it.each(["", "pending", "approve", "APPROVED", "deleted"])("10. decision %s is an error with no DB call", async (d) => {
    const { deps, db } = makeDeps(NAV);
    expect(await reviewReport(deps, "rep_1", d, null, NOW)).toEqual({ ok: false, error: "decision" });
    expect(db.reviewPending).not.toHaveBeenCalled();
  });

  it("11. never sets verification (approval is not verification)", async () => {
    const { deps, db } = makeDeps(NAV);
    await reviewReport(deps, "rep_1", "approved", null, NOW);
    expect(db.reviewPending.mock.calls[0][1]).not.toHaveProperty("verification");
  });
});

describe("reviewReport: only pending reports can be reviewed", () => {
  it("12. an already-reviewed or missing report returns notPending", async () => {
    const { deps, db } = makeDeps(NAV, false);
    expect(await reviewReport(deps, "rep_1", "rejected", null, NOW)).toEqual({ ok: false, notPending: true });
    expect(db.reviewPending).toHaveBeenCalledTimes(1);
  });

  it("13. a blank id returns notPending without a DB call", async () => {
    const { deps, db } = makeDeps(NAV);
    expect(await reviewReport(deps, "  ", "approved", null, NOW)).toEqual({ ok: false, notPending: true });
    expect(db.reviewPending).not.toHaveBeenCalled();
  });
});
