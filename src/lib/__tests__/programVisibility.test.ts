import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";

const findMany = vi.fn();
vi.mock("@/lib/prisma", () => ({ prisma: { program: { findMany: (a: unknown) => findMany(a) } } }));

import { PUBLIC_PROGRAM_WHERE } from "@/lib/programVisibility";
import { loadComparison } from "@/lib/loadComparison";

beforeEach(() => findMany.mockReset());

describe("retired programs are hidden from public views", () => {
  it("1. the public filter is active-only", () => {
    expect(PUBLIC_PROGRAM_WHERE).toEqual({ status: "active" });
  });

  it("2. loadComparison asks the database for active programs only (compare and Ari share it)", async () => {
    findMany.mockResolvedValue([]);
    await loadComparison("a,b");
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ status: "active" }) }),
    );
  });

  it("3. a retired id comes back missing, so no comparison is built", async () => {
    findMany.mockResolvedValue([]); // the database filter drops the retired row
    const r = await loadComparison("retired-1,retired-2");
    expect(r.kind).toBe("empty");
    expect(r).toHaveProperty("missingCount", 2);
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
