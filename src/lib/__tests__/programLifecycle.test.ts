import { describe, it, expect, vi } from "vitest";
import {
  retireProgram,
  unretireProgram,
  confirmProgram,
  type LifecycleDeps,
} from "@/lib/programLifecycle";

const NOW = new Date("2026-12-03T18:00:00Z");

// Stand-in for Clerk: getMetadata returns what currentUser()?.publicMetadata would.
function makeDeps(metadata: unknown, exists = true) {
  const db = {
    exists: vi.fn(async () => exists),
    setStatus: vi.fn(async () => undefined),
    setConfirmedAt: vi.fn(async () => undefined),
  };
  const deps: LifecycleDeps = { getMetadata: async () => metadata, db };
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

  it("7. un-retire sets status back to active", async () => {
    const { deps, db } = makeDeps(NAV);
    expect(await unretireProgram(deps, "p1")).toEqual({ ok: true, id: "p1" });
    expect(db.setStatus).toHaveBeenCalledWith("p1", "active");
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

  it("10. the database dependency has no delete operation (never hard-delete)", () => {
    const { db } = makeDeps(NAV);
    expect(Object.keys(db).sort()).toEqual(["exists", "setConfirmedAt", "setStatus"]);
  });
});
