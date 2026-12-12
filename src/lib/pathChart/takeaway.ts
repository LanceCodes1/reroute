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

// Lance, Dec 11: a short description per line, from the chart's own numbers. Only chart labels (Month N, Year N, $0)
// appear as digits. Unknown months are never read as $0: a line that starts late or stops early says so (review, Dec 11).
// "if hired": a job's whole line, or pay that starts or climbs after the program ends.
function sentence(path: PathProjection, pathType: string | null): string {
  const known = path.months.filter((m): m is typeof m & { mid: number } => m.mid !== null);
  if (known.length === 0) return `${path.name} has no pay figures yet.`;
  const length = programMonths(path, pathType);
  const isJob = length === "job";
  const hired = (month: number) =>
    isJob ? "" : (length === null ? pathType === "TRAINING" : month > length) ? ", if hired" : "";
  const dollars = (cents: number) => Math.round(cents / 100); // whole dollars, as the chart shows them
  const end = isJob ? ", if hired." : ".";

  const first = known[0];
  const last = known[known.length - 1];
  const chartEnd = path.months[path.months.length - 1].month;
  const before = first.month > path.months[0].month ? `${path.name}'s pay isn't known before ${formatMonthLabel(first.month)}. ` : "";
  const after = last.month < chartEnd ? ` Its pay isn't known after ${formatMonthLabel(last.month)}.` : "";
  const subject = before ? "It" : path.name;

  let shape: string;
  if (dollars(first.mid) === 0) {
    const paid = known.find((m) => dollars(m.mid) > 0);
    if (paid) shape = `${subject} starts at $0 and climbs at ${formatMonthLabel(paid.month)}${hired(paid.month)}${end}`;
    else if (after) shape = `${subject} starts at $0${isJob ? ", if hired" : ""}.`; // later months unknown: never "stays at $0"
    else shape = `${subject} stays at $0${end}`;
  } else {
    const level = dollars(first.mid);
    const opening = `${subject} pays from ${formatMonthLabel(first.month)}`;
    const startHire = hired(first.month); // pay that first shows after the program is a job's pay
    const change = known.find((m) => Math.abs(dollars(m.mid) - level) >= CHANGE * level);
    if (!change) shape = `${opening} and stays about flat${startHire ? `${startHire}.` : end}`;
    else if (dollars(change.mid) > level) shape = `${opening} and climbs at ${formatMonthLabel(change.month)}${hired(change.month)}${end}`;
    else shape = `${opening}, then drops at ${formatMonthLabel(change.month)}${end}`;
  }
  return `${before}${shape}${after}`;
}

// The takeaway under the Compare chart: the paths in the chart's order, one sentence each.
export function chartTakeaway(paths: PathProjection[], pathTypes: Record<string, string | null>): string {
  return paths.map((p) => sentence(p, pathTypes[p.programId] ?? null)).join(" ");
}
