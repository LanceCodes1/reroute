import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";

type Args = { where: { id: { in: string[] }; status?: string } };
const ROWS = [
  { id: "a", status: "active", reports: [] },
  { id: "gone", status: "retired", reports: [] },
];
const findMany = vi.fn();
// Fake table: applies the `where` it is given, so a missing status filter would leak the retired row.
const fakeTable = async ({ where }: Args) =>
  ROWS.filter((r) => where.id.in.includes(r.id) && (!where.status || r.status === where.status));
vi.mock("@/lib/prisma", () => ({ prisma: { program: { findMany: (a: Args) => findMany(a) } } }));

import { PUBLIC_PROGRAM_WHERE } from "@/lib/programVisibility";
import { loadComparison } from "@/lib/loadComparison";

beforeEach(() => {
  findMany.mockReset();
  findMany.mockImplementation(fakeTable);
});

describe("retired programs are hidden from public views", () => {
  it("1. the public filter is active-only", () => {
    expect(PUBLIC_PROGRAM_WHERE).toEqual({ status: "active" });
  });

  it("2. loadComparison asks the database for active programs only (compare and Ari share it)", async () => {
    await loadComparison("a,b");
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ status: "active" }) }),
    );
  });

  it("3. a retired id never reaches the comparison (counted as missing)", async () => {
    const r = await loadComparison("a,gone");
    expect(r.kind).toBe("empty"); // only one active program is left
    expect(r).toHaveProperty("missingCount", 1);
    const rows = await findMany.mock.results[0].value;
    expect(rows.map((x: { id: string }) => x.id)).toEqual(["a"]);
  });

  it.each(["src/app/programs/page.tsx", "src/app/programs/[id]/page.tsx", "src/lib/loadComparison.ts"])(
    "4. %s filters with PUBLIC_PROGRAM_WHERE, not an inline filter",
    (file) => {
      const src = readFileSync(file, "utf8");
      expect(src).toContain("PUBLIC_PROGRAM_WHERE");
      expect(src).not.toMatch(/status:\s*"active"/);
    },
  );
});
