import { describe, it, expect, vi, beforeEach } from "vitest";
import { SEED_PROGRAMS, SEED_REPORTS } from "@/data/seedData";
import { projectPath } from "@/lib/projection/projectPath";
import { NOW } from "./ariFixtures";

type Args = { where: { status?: string }; include: { reports: { where: { status: string } } }; orderBy?: unknown };
const findMany = vi.fn();
// Fake table: applies the `where` and the report filter it is given, so a missing filter would leak rows.
const fakeTable = async ({ where, include }: Args) =>
  SEED_PROGRAMS.filter((p) => !where.status || p.status === where.status).map((p) => ({
    ...p,
    reports: SEED_REPORTS.filter((r) => r.programId === p.id && (!include?.reports?.where?.status || r.status === include.reports.where.status)),
  }));
vi.mock("@/lib/prisma", () => ({ prisma: { program: { findMany: (a: Args) => findMany(a) } } }));

import { loadStackOptions } from "@/lib/loadStackOptions";

beforeEach(() => {
  findMany.mockReset();
  findMany.mockImplementation(fakeTable);
});

describe("loadStackOptions (U18)", () => {
  it("1. asks for active programs only, with approved reports only", async () => {
    await loadStackOptions(NOW);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: "active" }),
        include: { reports: { where: { status: "approved" } } },
      }),
    );
  });

  it("2. returns every active program and no retired one", async () => {
    const r = await loadStackOptions(NOW);
    if (r.kind !== "ok") throw new Error("expected ok");
    const active = SEED_PROGRAMS.filter((p) => p.status === "active").map((p) => p.id).sort();
    expect(r.options.map((o) => o.id).sort()).toEqual(active);
    const retired = SEED_PROGRAMS.filter((p) => p.status !== "active").map((p) => p.id);
    for (const id of retired) expect(r.options.some((o) => o.id === id), id).toBe(false);
  });

  it("3. each option carries the existing projectPath result for that program (approved reports, same clock)", async () => {
    const r = await loadStackOptions(NOW);
    if (r.kind !== "ok") throw new Error("expected ok");
    for (const o of r.options) {
      const row = SEED_PROGRAMS.find((p) => p.id === o.id)!;
      const approved = SEED_REPORTS.filter((x) => x.programId === o.id && x.status === "approved");
      expect(o.projection, o.id).toEqual(projectPath(row, approved, NOW));
    }
    const aide = r.options.find((o) => o.id === "prog-night-aide")!;
    expect(aide).toMatchObject({ ifHired: true, effort: "40 hrs/week · Ongoing · Heavy" });
  });

  it("4. a database error means unavailable, never a partial list", async () => {
    findMany.mockRejectedValue(new Error("db down"));
    expect(await loadStackOptions(NOW)).toEqual({ kind: "unavailable" });
  });
});
