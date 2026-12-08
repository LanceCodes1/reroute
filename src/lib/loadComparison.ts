import { prisma } from "@/lib/prisma";
import { PUBLIC_PROGRAM_WHERE } from "@/lib/programVisibility";
import { comparePrograms, type Comparison } from "@/lib/comparePrograms";
import { matchSelection } from "@/lib/matchSelection";
import { parseCompareIds } from "@/lib/parseCompareIds";
import { toProgramDetails, type ProgramDetails } from "@/lib/ari/programDetails";
import { projectPath } from "@/lib/projection/projectPath";
import { summarizePaths } from "@/lib/projection/summarizePaths";
import type { PathProjection, PathSummary } from "@/lib/projection/types";

// Path Builder numbers, computed on the server. null means the projection failed; the comparison still works.
// pathTypes comes from the program rows (not the projection) so the UI can say "if hired" for JOB paths.
export type PathBuilderData = { paths: PathProjection[]; summary: PathSummary; pathTypes: Record<string, string | null> };

export type LoadedComparison =
  | {
      kind: "ok";
      comparison: Comparison;
      projection: PathBuilderData | null;
      details: Record<string, ProgramDetails>; // U33: for Ari only (requirements, format, what you do, rules)
      missingCount: number;
      extraCount: number;
    }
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
  const now = new Date();
  let comparison: Comparison;
  try {
    comparison = comparePrograms(ordered, now);
  } catch {
    return { kind: "unavailable" };
  }

  // Guarded on its own: a projection failure hides the chart, never the comparison table or Ask Ari.
  let projection: PathBuilderData | null = null;
  try {
    const paths = ordered.map((row) => projectPath(row, row.reports, now));
    const pathTypes = Object.fromEntries(ordered.map((row) => [row.id, row.pathType ?? null]));
    projection = { paths, summary: summarizePaths(paths), pathTypes };
  } catch {
    projection = null;
  }
  const details = Object.fromEntries(ordered.map((row) => [row.id, toProgramDetails(row)]));
  return { kind: "ok", comparison, projection, details, missingCount, extraCount };
}
