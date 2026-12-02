import { prisma } from "@/lib/prisma";
import { PUBLIC_PROGRAM_WHERE } from "@/lib/programVisibility";
import { comparePrograms, type Comparison } from "@/lib/comparePrograms";
import { matchSelection } from "@/lib/matchSelection";
import { parseCompareIds } from "@/lib/parseCompareIds";

export type LoadedComparison =
  | { kind: "ok"; comparison: Comparison; missingCount: number; extraCount: number }
  | { kind: "empty"; missingCount: number; extraCount: number }
  | { kind: "unavailable" };

// One path from raw ids to a comparison, shared by /compare and Ask Ari so both see the same facts.
export async function loadComparison(raw: string | string[] | undefined): Promise<LoadedComparison> {
  const { ids, extraCount } = parseCompareIds(raw);

  // Active programs only; a retired or unknown id counts as missing.
  const rows = await prisma.program.findMany({
    where: { id: { in: ids }, ...PUBLIC_PROGRAM_WHERE },
    include: { reports: { where: { status: "approved" } } }, // pending/rejected never leave the DB for public pages
  });
  const { ordered, missingCount } = matchSelection(ids, rows);

  if (ordered.length < 2) return { kind: "empty", missingCount, extraCount };

  // Only comparePrograms is guarded: a bad report row means "unavailable", never a partial table.
  try {
    return { kind: "ok", comparison: comparePrograms(ordered, new Date()), missingCount, extraCount };
  } catch {
    return { kind: "unavailable" };
  }
}
