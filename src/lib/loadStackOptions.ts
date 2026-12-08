import { prisma } from "@/lib/prisma";
import { PUBLIC_PROGRAM_WHERE } from "@/lib/programVisibility";
import { formatEffort } from "@/lib/pathChart/effortText";
import { ifHiredNote } from "@/lib/pathChart/pathTypeNote";
import { programLengthMonths, type ProgramLength } from "@/lib/projection/programLength";
import { projectPath } from "@/lib/projection/projectPath";
import type { PathProjection } from "@/lib/projection/types";

// U46: `length` (the shared program-length rule) lets Build my stack add overlapping program pay.
export type StackOption = { id: string; name: string; ifHired: boolean; effort: string; projection: PathProjection; length: ProgramLength };
export type LoadedStackOptions = { kind: "ok"; options: StackOption[] } | { kind: "unavailable" };

// Build my stack: every active program with its Path Builder projection, computed on the server (read-only).
// Any failure means "unavailable", never a partial list.
export async function loadStackOptions(now: Date = new Date()): Promise<LoadedStackOptions> {
  try {
    const rows = await prisma.program.findMany({
      where: { ...PUBLIC_PROGRAM_WHERE },
      include: { reports: { where: { status: "approved" } } }, // pending/rejected never leave the DB for public pages
      orderBy: { name: "asc" },
    });
    const options = rows.map((row) => {
      const projection = projectPath(row, row.reports, now);
      return {
        id: row.id,
        name: row.name,
        ifHired: ifHiredNote(row.pathType) !== null,
        effort: formatEffort(projection.effort, row.pathType),
        projection,
        length: programLengthMonths(row),
      };
    });
    return { kind: "ok", options };
  } catch {
    return { kind: "unavailable" };
  }
}
