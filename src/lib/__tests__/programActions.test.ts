import { describe, it, expect, vi } from "vitest";
import { createProgram, updateProgram, type ProgramDeps } from "@/lib/programActions";

const valid = { name: "TEST – Sample", orgName: "Sample Org", payType: "not_specified" };

// Stand-in for Clerk: getMetadata returns what currentUser()?.publicMetadata would.
function makeDeps(metadata: unknown, exists = true) {
  const db = {
    create: vi.fn(async () => ({ id: "new-id" })),
    update: vi.fn(async () => undefined),
    exists: vi.fn(async () => exists),
  };
  const deps: ProgramDeps = { getMetadata: async () => metadata, db };
  return { deps, db };
}

describe("createProgram / updateProgram permissions", () => {
  it("1. signed-out caller is refused and the database is never touched", async () => {
    const { deps, db } = makeDeps(null);
    const r = await createProgram(deps, valid);
    expect(r).toEqual({ ok: false, forbidden: true });
    expect(db.create).not.toHaveBeenCalled();
  });

  it("2. signed-in user without the navigator role is refused on create", async () => {
    const { deps, db } = makeDeps({});
    const r = await createProgram(deps, valid);
    expect(r).toEqual({ ok: false, forbidden: true });
    expect(db.create).not.toHaveBeenCalled();
  });

  it("3. a wrong role value is refused on update", async () => {
    const { deps, db } = makeDeps({ role: "admin" });
    const r = await updateProgram(deps, "p1", valid);
    expect(r).toEqual({ ok: false, forbidden: true });
    expect(db.update).not.toHaveBeenCalled();
    expect(db.exists).not.toHaveBeenCalled();
  });

  it("4. a non-navigator with invalid input still gets forbidden, not field errors", async () => {
    const { deps } = makeDeps({ role: "participant" });
    const r = await createProgram(deps, { name: "" });
    expect(r).toEqual({ ok: false, forbidden: true });
  });

  it("5. a navigator can create; the validated data reaches the database", async () => {
    const { deps, db } = makeDeps({ role: "navigator" });
    const r = await createProgram(deps, { ...valid, name: "  TEST – Padded  " });
    expect(r).toEqual({ ok: true, id: "new-id" });
    expect(db.create).toHaveBeenCalledWith(expect.objectContaining({ name: "TEST – Padded" }));
  });

  it("6. a navigator with invalid input gets field errors and no database write", async () => {
    const { deps, db } = makeDeps({ role: "navigator" });
    const r = await createProgram(deps, { ...valid, name: "" });
    expect(r.ok).toBe(false);
    expect(r).toHaveProperty("errors.name");
    expect(db.create).not.toHaveBeenCalled();
  });

  it("7. a navigator can update an existing program", async () => {
    const { deps, db } = makeDeps({ role: "navigator" });
    const r = await updateProgram(deps, "p1", valid);
    expect(r).toEqual({ ok: true, id: "p1" });
    expect(db.update).toHaveBeenCalledWith("p1", expect.objectContaining({ orgName: "Sample Org" }));
  });

  it("8. updating a program that does not exist reports not-found without writing", async () => {
    const { deps, db } = makeDeps({ role: "navigator" }, false);
    const r = await updateProgram(deps, "missing", valid);
    expect(r).toEqual({ ok: false, notFound: true });
    expect(db.update).not.toHaveBeenCalled();
  });

  it("9. if the auth lookup throws, the caller is refused", async () => {
    const { db } = makeDeps({ role: "navigator" });
    const deps: ProgramDeps = {
      getMetadata: async () => {
        throw new Error("clerk down");
      },
      db,
    };
    const r = await createProgram(deps, valid);
    expect(r).toEqual({ ok: false, forbidden: true });
    expect(db.create).not.toHaveBeenCalled();
  });
});
