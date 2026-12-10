import { describe, expect, it, vi } from "vitest";
import { OWN_FLYER_LINE, decideWhere, reviewFlyer, type FlyerReviewDeps } from "@/lib/flyer/reviewFlyer";

// Flyer Drop v2: a navigator approves (it goes live) or rejects (retired, never deleted) a pending flyer. Only pending
// flyers change. Self-approval never counts; rejecting your own is allowed (a withdraw).
const NAV = { role: "navigator" };
const ME = "user_navigator";
type Row = { status: string; submittedBy: string | null };
type DB = FlyerReviewDeps["db"];

function makeDeps(caller: { userId: string; metadata: unknown } | null, row: Row | null = { status: "pending", submittedBy: "user_participant" }) {
  const db = {
    // Like the real conditional update: changes 1 row only when the filter matches the row.
    decide: vi.fn<DB["decide"]>(async (_id, to, callerId) => {
      if (!row || row.status !== "pending") return 0;
      if (to === "active" && row.submittedBy === callerId) return 0;
      return 1;
    }),
    findStatus: vi.fn<DB["findStatus"]>(async () => row),
  };
  const deps: FlyerReviewDeps = { getCaller: async () => caller, db };
  return { deps, db };
}

describe("reviewFlyer: who may decide", () => {
  for (const [who, caller] of [
    ["signed out", null],
    ["no navigator role", { userId: "user_x", metadata: {} }],
    ["wrong role value", { userId: "user_x", metadata: { role: "Navigator" } }],
  ] as const) {
    it(`1. ${who}: refused before any database call`, async () => {
      const { deps, db } = makeDeps(caller);
      expect(await reviewFlyer(deps, "p1", "approve")).toEqual({ ok: false, forbidden: true });
      expect(db.decide).not.toHaveBeenCalled();
    });
  }

  it("2. Clerk failing means refused", async () => {
    const { db } = makeDeps(null);
    const deps: FlyerReviewDeps = { getCaller: async () => Promise.reject(new Error("clerk down")), db };
    expect(await reviewFlyer(deps, "p1", "approve")).toEqual({ ok: false, forbidden: true });
  });

  it("3. an unknown decision is refused without a write", async () => {
    const { deps, db } = makeDeps({ userId: ME, metadata: NAV });
    expect(await reviewFlyer(deps, "p1", "publish")).toEqual({ ok: false, error: "decision" });
    expect(db.decide).not.toHaveBeenCalled();
  });
});

describe("reviewFlyer: decisions", () => {
  it("4. approve puts a participant's pending flyer live", async () => {
    const { deps, db } = makeDeps({ userId: ME, metadata: NAV });
    expect(await reviewFlyer(deps, "p1", "approve")).toEqual({ ok: true, decision: "approve" });
    expect(db.decide).toHaveBeenCalledWith("p1", "active", ME);
  });

  it("5. reject retires it (never deletes)", async () => {
    const { deps, db } = makeDeps({ userId: ME, metadata: NAV });
    expect(await reviewFlyer(deps, "p1", "reject")).toEqual({ ok: true, decision: "reject" });
    expect(db.decide).toHaveBeenCalledWith("p1", "retired", ME);
  });

  it("6. self-approval never counts: approving your own flyer is refused", async () => {
    const { deps } = makeDeps({ userId: ME, metadata: NAV }, { status: "pending", submittedBy: ME });
    expect(await reviewFlyer(deps, "p1", "approve")).toEqual({ ok: false, ownSubmission: true });
    expect(OWN_FLYER_LINE).toBe("You sent this one. Another navigator has to approve it.");
  });

  it("7. rejecting your own flyer is allowed (a withdraw)", async () => {
    const { deps } = makeDeps({ userId: ME, metadata: NAV }, { status: "pending", submittedBy: ME });
    expect(await reviewFlyer(deps, "p1", "reject")).toEqual({ ok: true, decision: "reject" });
  });

  it("8. only pending flyers change: an already decided one (or a navigator's own program) is refused", async () => {
    for (const status of ["active", "retired"]) {
      const { deps } = makeDeps({ userId: ME, metadata: NAV }, { status, submittedBy: "user_participant" });
      expect(await reviewFlyer(deps, "p1", "approve")).toEqual({ ok: false, notPending: true });
      expect(await reviewFlyer(deps, "p1", "reject")).toEqual({ ok: false, notPending: true });
    }
  });

  it("9. an unknown id is not pending", async () => {
    const { deps } = makeDeps({ userId: ME, metadata: NAV }, null);
    expect(await reviewFlyer(deps, "nope", "approve")).toEqual({ ok: false, notPending: true });
  });

  it("10. the database stand-in has no delete", () => {
    const { db } = makeDeps({ userId: ME, metadata: NAV });
    expect(Object.keys(db).sort()).toEqual(["decide", "findStatus"]);
  });
});

describe("the real update's filter (one conditional write)", () => {
  it("11. approve: pending only, and never the caller's own (a null sender spelled out)", () => {
    expect(decideWhere("p1", "active", ME)).toEqual({
      id: "p1",
      status: "pending",
      OR: [{ submittedBy: null }, { submittedBy: { not: ME } }],
    });
  });

  it("12. reject: pending only, anyone's (including your own)", () => {
    expect(decideWhere("p1", "retired", ME)).toEqual({ id: "p1", status: "pending" });
  });
});
