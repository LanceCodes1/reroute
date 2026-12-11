import { describe, it, expect, vi } from "vitest";
import {
  retireProgram,
  unretireProgram,
  unretireWhere,
  confirmProgram,
  type LifecycleDeps,
} from "@/lib/programLifecycle";

const NOW = new Date("2026-12-03T18:00:00Z");

// Stand-in for Clerk: getMetadata returns what currentUser()?.publicMetadata would.
// Changed Dec 9 (Flyer Drop v2, Lance approved): the caller's id is read too, and the database stand-in has the
// conditional un-retire (retired only, never the caller's own submission) and a status lookup. Still no delete.
const ME = "user_me";
function makeDeps(metadata: unknown, exists = true, row: { status: string; submittedBy: string | null } = { status: "retired", submittedBy: null }) {
  const db = {
    exists: vi.fn(async () => exists),
    setStatus: vi.fn(async () => undefined),
    setConfirmedAt: vi.fn(async () => undefined),
    // Like the real conditional update: changes 1 row only when retired and not sent by the caller.
    activateRetired: vi.fn(async (_id: string, callerId: string) => (row.status === "retired" && row.submittedBy !== callerId ? 1 : 0)),
    findStatus: vi.fn(async () => (exists ? row : null)),
  };
  const deps: LifecycleDeps = { getMetadata: async () => metadata, getUserId: async () => (metadata ? ME : null), db };
  return { deps, db };
}

const NAV = { role: "navigator" };
const calls = [
  ["retireProgram", (d: LifecycleDeps) => retireProgram(d, "p1")],
  ["unretireProgram", (d: LifecycleDeps) => unretireProgram(d, "p1")],
  ["confirmProgram", (d: LifecycleDeps) => confirmProgram(d, "p1", NOW)],
] as const;

describe.each(calls)("%s permissions", (_name, run) => {
  it("1. signed-out caller is refused and the database is never touched", async () => {
    const { deps, db } = makeDeps(null);
    expect(await run(deps)).toEqual({ ok: false, forbidden: true });
    expect(db.exists).not.toHaveBeenCalled();
    expect(db.setStatus).not.toHaveBeenCalled();
    expect(db.setConfirmedAt).not.toHaveBeenCalled();
    expect(db.activateRetired).not.toHaveBeenCalled();
  });

  it("2. signed-in user without the navigator role is refused", async () => {
    const { deps, db } = makeDeps({});
    expect(await run(deps)).toEqual({ ok: false, forbidden: true });
    expect(db.setStatus).not.toHaveBeenCalled();
    expect(db.setConfirmedAt).not.toHaveBeenCalled();
  });

  it("3. a wrong role value is refused", async () => {
    const { deps, db } = makeDeps({ role: "admin" });
    expect(await run(deps)).toEqual({ ok: false, forbidden: true });
    expect(db.exists).not.toHaveBeenCalled();
  });

  it("4. if the auth lookup throws, the caller is refused", async () => {
    const { db } = makeDeps(NAV);
    const deps: LifecycleDeps = {
      getMetadata: async () => {
        throw new Error("clerk down");
      },
      getUserId: async () => ME,
      db,
    };
    expect(await run(deps)).toEqual({ ok: false, forbidden: true });
    expect(db.setStatus).not.toHaveBeenCalled();
    expect(db.setConfirmedAt).not.toHaveBeenCalled();
  });

  it("5. an unknown id reports not-found without writing", async () => {
    const { deps, db } = makeDeps(NAV, false);
    expect(await run(deps)).toEqual({ ok: false, notFound: true });
    expect(db.setStatus).not.toHaveBeenCalled();
    expect(db.setConfirmedAt).not.toHaveBeenCalled();
  });
});

describe("lifecycle behavior for a navigator", () => {
  it("6. retire soft-retires: sets status to retired and nothing else", async () => {
    const { deps, db } = makeDeps(NAV);
    expect(await retireProgram(deps, "p1")).toEqual({ ok: true, id: "p1" });
    expect(db.setStatus).toHaveBeenCalledWith("p1", "retired");
    expect(db.setConfirmedAt).not.toHaveBeenCalled();
  });

  // Changed Dec 9 (Flyer Drop v2, Lance approved): un-retire is one conditional update, never a plain status write.
  it("7. un-retire sets a retired program back to active, with the caller's id for the own-submission check", async () => {
    const { deps, db } = makeDeps(NAV);
    expect(await unretireProgram(deps, "p1")).toEqual({ ok: true, id: "p1" });
    expect(db.activateRetired).toHaveBeenCalledWith("p1", ME);
    expect(db.setStatus).not.toHaveBeenCalled();
  });

  it("8. confirm stamps lastConfirmedAt with the given time", async () => {
    const { deps, db } = makeDeps(NAV);
    expect(await confirmProgram(deps, "p1", NOW)).toEqual({ ok: true, id: "p1" });
    expect(db.setConfirmedAt).toHaveBeenCalledWith("p1", NOW);
    expect(db.setStatus).not.toHaveBeenCalled();
  });

  it("9. retiring twice is fine (idempotent)", async () => {
    const { deps } = makeDeps(NAV);
    expect((await retireProgram(deps, "p1")).ok).toBe(true);
    expect((await retireProgram(deps, "p1")).ok).toBe(true);
  });

  // Changed Dec 9 (Flyer Drop v2, Lance approved): the two new operations are listed; still no delete.
  it("10. the database dependency has no delete operation (never hard-delete)", () => {
    const { db } = makeDeps(NAV);
    expect(Object.keys(db).sort()).toEqual(["activateRetired", "exists", "findStatus", "setConfirmedAt", "setStatus"]);
  });
});

// Flyer Drop v2 (Dec 9): close the Un-retire back door. A pending flyer is never "retired", so Un-retire can't put it
// live, and nobody can un-retire a program they sent themselves (self-approval never counts).
describe("un-retire: retired only, never your own submission", () => {
  it("11. a pending program is refused (approval is the only way live) and nothing is written", async () => {
    const { deps, db } = makeDeps(NAV, true, { status: "pending", submittedBy: "user_participant" });
    expect(await unretireProgram(deps, "p1")).toEqual({ ok: false, notRetired: true });
    expect(db.setStatus).not.toHaveBeenCalled();
  });

  it("12. an active program is refused as not retired", async () => {
    const { deps } = makeDeps(NAV, true, { status: "active", submittedBy: null });
    expect(await unretireProgram(deps, "p1")).toEqual({ ok: false, notRetired: true });
  });

  it("13. a retired program the caller sent (a rejected or withdrawn flyer) is refused", async () => {
    const { deps, db } = makeDeps(NAV, true, { status: "retired", submittedBy: ME });
    expect(await unretireProgram(deps, "p1")).toEqual({ ok: false, ownSubmission: true });
    expect(db.setStatus).not.toHaveBeenCalled();
  });

  it("14. a retired program someone else sent can be un-retired by this navigator", async () => {
    const { deps } = makeDeps(NAV, true, { status: "retired", submittedBy: "user_participant" });
    expect(await unretireProgram(deps, "p1")).toEqual({ ok: true, id: "p1" });
  });

  it("15. no caller id means refused, before any database call", async () => {
    const { db } = makeDeps(NAV);
    const deps: LifecycleDeps = { getMetadata: async () => NAV, getUserId: async () => null, db };
    expect(await unretireProgram(deps, "p1")).toEqual({ ok: false, forbidden: true });
    expect(db.exists).not.toHaveBeenCalled();
    expect(db.activateRetired).not.toHaveBeenCalled();
  });

  it("16. the real update's filter: retired only, and a null sender still counts as 'not you' (SQL NULL != x is not true)", () => {
    expect(unretireWhere("p1", ME)).toEqual({
      id: "p1",
      status: "retired",
      OR: [{ submittedBy: null }, { submittedBy: { not: ME } }],
    });
  });
});
