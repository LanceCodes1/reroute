"use server";

import { DEMO_TRIO } from "@/data/seedData";
import { validOrbIds } from "@/lib/ariOrb";
import { prisma } from "@/lib/prisma";
import { PUBLIC_PROGRAM_WHERE } from "@/lib/programVisibility";

// The orb panel's list of programs: names only, for display. Ari's numbers still come from askAriAction, which rebuilds
// the comparison on the server from the ids. Active programs only; at most 3 valid ids; anything else is the example trio.
export type OrbPrograms = { kind: "ok"; example: boolean; programs: { id: string; name: string }[] } | { kind: "unavailable" };

async function activeNames(ids: string[]): Promise<{ id: string; name: string }[]> {
  const rows = await prisma.program.findMany({ where: { id: { in: ids }, ...PUBLIC_PROGRAM_WHERE }, select: { id: true, name: true } });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id) => {
    const r = byId.get(id);
    return r ? [{ id: r.id, name: r.name }] : []; // only {id, name}, in the order asked
  });
}

export async function ariOrbPrograms(input: unknown): Promise<OrbPrograms> {
  try {
    const ids = validOrbIds(input);
    if (ids) {
      const programs = await activeNames(ids);
      if (programs.length >= 2) return { kind: "ok", example: false, programs };
    }
    const example = await activeNames(DEMO_TRIO);
    return example.length >= 2 ? { kind: "ok", example: true, programs: example } : { kind: "unavailable" };
  } catch {
    return { kind: "unavailable" };
  }
}
