import type { ProgramLength } from "@/lib/projection/programLength";
import type { SavedStack } from "@/lib/stack/stackStorage";

// U46 "Stack these" from Compare: /stack?ids=a,b(,c). The page loads them without saving until the person changes
// something.

export function stackHref(ids: string[]): string {
  return `/stack?ids=${ids.map(encodeURIComponent).join(",")}`;
}

// The second program starts the month after the first ends; Month 4 when that isn't known (a job, or no length).
// Never past Month 12.
export function secondStart(firstLength: ProgramLength): number {
  return typeof firstLength === "number" ? Math.min(firstLength + 1, 12) : 4;
}

export type StackFromIds = { kind: "pair"; stack: SavedStack } | { kind: "choose"; ids: string[] } | { kind: "none" };

// Unknown, retired (not offered) and repeated ids are ignored. Two: both load, the first from Month 1. Three: choose two.
export function stackFromIds(ids: string[], options: { id: string; length: ProgramLength }[]): StackFromIds {
  const byId = new Map(options.map((o) => [o.id, o]));
  const known = [...new Set(ids)].filter((id) => byId.has(id));
  if (known.length >= 3) return { kind: "choose", ids: known.slice(0, 3) };
  if (known.length < 2) return { kind: "none" };
  const [a, b] = known;
  return { kind: "pair", stack: { a: { programId: a, startMonth: 1 }, b: { programId: b, startMonth: secondStart(byId.get(a)!.length) } } };
}
