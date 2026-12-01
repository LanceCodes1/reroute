export interface MatchedSelection<T> {
  ordered: T[]; // found programs in the order of ids
  missingCount: number; // ids with no matching program
}

// Pure: puts programs in the picked order; generic so full Prisma rows pass through unchanged.
export function matchSelection<T extends { id: string }>(
  ids: string[],
  programs: T[],
): MatchedSelection<T> {
  const byId = new Map(programs.map((program) => [program.id, program]));

  const ordered: T[] = [];
  let missingCount = 0;
  // Walk the picked ids, not the database rows, so the URL order wins.
  for (const id of ids) {
    const found = byId.get(id);
    if (found) ordered.push(found); // same object, never a copy
    else missingCount++;
  }
  return { ordered, missingCount };
}
