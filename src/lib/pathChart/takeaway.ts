import { programLengthMonths } from "@/lib/projection/programLength";
import type { PathProjection } from "@/lib/projection/types";
import { formatMonthLabel } from "@/lib/pathChart/stopLabels";

// A change of a quarter or more from where the line started counts as a climb or a drop; less is "about flat".
const CHANGE = 0.25;

// How many months the program itself runs (pay after that is a job's pay, so it needs a hire). effort.weeks is
// durationDays / 7 rounded to one decimal, so rounding weeks × 7 gives the whole days back exactly.
function programMonths(path: PathProjection, pathType: string | null): number | "job" | null {
  const weeks = path.effort.weeks;
  return programLengthMonths({ pathType: pathType as Parameters<typeof programLengthMonths>[0]["pathType"], durationDays: weeks === null ? null : Math.round(weeks * 7) });
}

// Lance, Dec 11: one sentence per line, from the chart's own numbers. Only chart labels (Month N, Year N, $0) appear as
// digits; unknown months are skipped, never read as $0. "if hired": a job's whole line, or a climb after the program.
function sentence(path: PathProjection, pathType: string | null): string {
  const known = path.months.filter((m): m is typeof m & { mid: number } => m.mid !== null);
  if (known.length === 0) return `${path.name} has no pay figures yet.`;
  const length = programMonths(path, pathType);
  const isJob = length === "job";
  const hired = (month: number) =>
    isJob ? "" : (length === null ? pathType === "TRAINING" : month > length) ? ", if hired" : "";
  const dollars = (cents: number) => Math.round(cents / 100);
  const tail = isJob ? ", if hired." : ".";

  const first = known[0];
  if (dollars(first.mid) === 0) {
    const paid = known.find((m) => dollars(m.mid) > 0);
    if (!paid) return `${path.name} stays at $0${tail}`;
    return `${path.name} starts at $0 and climbs at ${formatMonthLabel(paid.month)}${hired(paid.month)}${tail}`;
  }
  const start = `${path.name} pays from ${formatMonthLabel(first.month)}`;
  const change = known.find((m) => Math.abs(m.mid - first.mid) >= CHANGE * first.mid);
  if (!change) return `${start} and stays about flat${tail}`;
  if (change.mid > first.mid) return `${start} and climbs at ${formatMonthLabel(change.month)}${hired(change.month)}${tail}`;
  return `${start}, then drops at ${formatMonthLabel(change.month)}${tail}`;
}

// The takeaway under the Compare chart: the paths in the chart's order, one sentence each.
export function chartTakeaway(paths: PathProjection[], pathTypes: Record<string, string | null>): string {
  return paths.map((p) => sentence(p, pathTypes[p.programId] ?? null)).join(" ");
}
