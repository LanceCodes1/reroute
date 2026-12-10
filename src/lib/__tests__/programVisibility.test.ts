import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";

type Args = { where: { id: { in: string[] }; status?: string } };
// Changed Dec 9 (Flyer Drop v2, Lance approved): a pending (participant flyer) row is in the fake table too.
const ROWS = [
  { id: "a", status: "active", reports: [] },
  { id: "gone", status: "retired", reports: [] },
  { id: "wait", status: "pending", reports: [] },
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

  it("3b. a pending flyer never reaches the comparison either (counted as missing)", async () => {
    const r = await loadComparison("a,wait");
    expect(r.kind).toBe("empty");
    expect(r).toHaveProperty("missingCount", 1);
  });

  // Changed Dec 9 (Flyer Drop v2, Lance approved): every public program query is listed, not just three.
  it.each([
    "src/app/programs/page.tsx",
    "src/app/programs/[id]/page.tsx",
    "src/lib/loadComparison.ts",
    "src/lib/loadStackOptions.ts",
    "src/app/ari/page.tsx",
    "src/app/programs/[id]/actions.ts",
    "mcp/data.ts",
  ])(
    "4. %s filters with PUBLIC_PROGRAM_WHERE, not an inline filter",
    (file) => {
      const src = readFileSync(file, "utf8");
      expect(src).toContain("PUBLIC_PROGRAM_WHERE");
      expect(src).not.toMatch(/status:\s*"active"/);
    },
  );
});

// Flyer Drop v2: who sent a flyer (a Clerk user id) is never part of a program row unless a query asks for it by name.
describe("submittedBy is left out of every program row by default", () => {
  it("5. the shared omit setting drops submittedBy from Program", async () => {
    const { PROGRAM_OMIT } = await import("@/lib/programVisibility");
    expect(PROGRAM_OMIT).toEqual({ program: { submittedBy: true } });
  });

  it.each(["src/lib/prisma.ts", "mcp/data.ts"])("6. %s builds its client with that omit setting", (file) => {
    expect(readFileSync(file, "utf8")).toMatch(/new PrismaClient\(\{[^}]*omit: PROGRAM_OMIT/);
  });

  it("7. no public page or loader asks for submittedBy", () => {
    for (const file of ["src/app/programs/page.tsx", "src/app/programs/[id]/page.tsx", "src/lib/loadComparison.ts", "src/lib/loadStackOptions.ts", "src/app/ari/page.tsx", "mcp/data.ts", "mcp/tools.ts"]) {
      expect(readFileSync(file, "utf8"), file).not.toContain("submittedBy");
    }
  });
});
