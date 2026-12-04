import { HIDDEN_REASON, type PathProjection, type PathSummary } from "@/lib/projection/types";

const midAt = (p: PathProjection, month: number) => p.months.find((m) => m.month === month)?.mid ?? null;

// Total mid over months 1–12; any unknown month means no Year 1 total.
function yearOneTotal(p: PathProjection): number | null {
  let total = 0;
  for (let m = 1; m <= 12; m++) {
    const v = midAt(p, m);
    if (v === null) return null;
    total += v;
  }
  return total;
}

// Every id tied at the highest known value, in input order. Unknown values never win.
function most(paths: PathProjection[], value: (p: PathProjection) => number | null): string[] {
  const scored = paths.map((p) => ({ id: p.programId, v: value(p) })).filter((s) => s.v !== null) as {
    id: string;
    v: number;
  }[];
  if (scored.length === 0) return [];
  const top = Math.max(...scored.map((s) => s.v));
  return scored.filter((s) => s.v === top).map((s) => s.id);
}

// Names which path earns most today, over Year 1, and at Year 5. Not a score: retired paths never count.
export function summarizePaths(paths: PathProjection[]): PathSummary {
  const live = paths.filter((p) => p.hiddenReason !== HIDDEN_REASON.retired);
  return {
    mostToday: most(live, (p) => midAt(p, 1)),
    mostAtYear1: most(live, yearOneTotal),
    mostAtYear5: most(live, (p) => midAt(p, 60)),
  };
}
