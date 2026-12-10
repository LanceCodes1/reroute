// Ari orb must-hold 4: ariOrbPrograms returns active programs only, at most 3 valid ids, {id, name} only; anything else
// falls back to the example trio. The database is a stand-in.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_TRIO } from "@/data/seedData";

const h = vi.hoisted(() => ({ findMany: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { program: { findMany: (a: unknown) => h.findMany(a) } } }));

import { ariOrbPrograms } from "@/app/ari-orb/actions";

const row = (id: string) => ({ id, name: `Name ${id}` });
// A stand-in database: only these ids are active.
const ACTIVE = new Set([...DEMO_TRIO, "prog-a", "prog-b", "prog-c"]);
beforeEach(() => {
  h.findMany.mockReset().mockImplementation(async (args: { where: { id: { in: string[] }; status: string } }) =>
    args.where.status === "active" ? args.where.id.in.filter((id) => ACTIVE.has(id)).map(row) : [],
  );
});

describe("ariOrbPrograms", () => {
  it("1. 2 or 3 active ids: those programs, in the order asked, only {id, name}", async () => {
    const out = await ariOrbPrograms(["prog-c", "prog-a", "prog-b"]);
    expect(out).toEqual({ kind: "ok", example: false, programs: [row("prog-c"), row("prog-a"), row("prog-b")] });
    expect(Object.keys(out.kind === "ok" ? out.programs[0] : {}).sort()).toEqual(["id", "name"]);
  });

  it("2. the query asks for active programs only, and selects only id and name", async () => {
    await ariOrbPrograms(["prog-a", "prog-b"]);
    expect(h.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ status: "active" }), select: { id: true, name: true } }));
  });

  it("3. a retired or unknown id is dropped; if fewer than 2 are left, the example trio", async () => {
    expect(await ariOrbPrograms(["prog-a", "retired-1", "prog-b"])).toMatchObject({ example: false, programs: [row("prog-a"), row("prog-b")] });
    const out = await ariOrbPrograms(["prog-a", "retired-1"]);
    expect(out).toEqual({ kind: "ok", example: true, programs: DEMO_TRIO.map(row) });
  });

  it("4. bad input (more than 3, odd characters, not an array, nothing) is the example trio, and the odd ids never reach the database", async () => {
    for (const bad of [["a", "b", "c", "d"], ["a", "b;DROP"], "prog-a,prog-b", null, undefined, [], 42]) {
      h.findMany.mockClear();
      const out = await ariOrbPrograms(bad);
      expect(out, JSON.stringify(bad)).toEqual({ kind: "ok", example: true, programs: DEMO_TRIO.map(row) });
      for (const call of h.findMany.mock.calls) expect(call[0].where.id.in).toEqual(DEMO_TRIO);
    }
  });

  it("5. the example trio itself is unavailable (fewer than 2 active): unavailable, never an empty list", async () => {
    h.findMany.mockResolvedValue([row(DEMO_TRIO[0])]);
    expect(await ariOrbPrograms(null)).toEqual({ kind: "unavailable" });
  });

  it("6. the database fails: unavailable, not a thrown error", async () => {
    h.findMany.mockRejectedValue(new Error("db down"));
    expect(await ariOrbPrograms(["prog-a", "prog-b"])).toEqual({ kind: "unavailable" });
  });
});
