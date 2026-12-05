import { PROJECTION_MONTHS, type MonthProjection } from "@/lib/projection/types";

// Chart geometry. Pure: the SVG component only draws what these return.
const YEAR_ONE_SHARE = 0.6; // Year 1 (months 1–12) takes 60% of the width
const CHECKPOINTS = [12, 24, 36, 60]; // anchors of the right-hand 40%, equally spaced

// x position (0..width) for a month. Months between checkpoints sit between their anchors.
export function monthToX(month: number, width: number): number {
  const m = Math.min(Math.max(month, 1), 60);
  const yearOneWidth = width * YEAR_ONE_SHARE;
  if (m <= 12) return ((m - 1) / 11) * yearOneWidth;
  const slot = (width - yearOneWidth) / 3;
  const i = CHECKPOINTS.findIndex((c) => m <= c) - 1; // m is in [CHECKPOINTS[i], CHECKPOINTS[i + 1]]
  const a = CHECKPOINTS[i];
  const b = CHECKPOINTS[i + 1];
  return yearOneWidth + slot * i + (slot * (m - a)) / (b - a);
}

// Fine steps so the axis max lands just above the data instead of doubling it.
const NICE_STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 10];

// Axis max in cents: the next nice step × a power of ten. Nothing to scale → $1,000.
export function niceMax(maxCents: number | null): number {
  if (maxCents === null || maxCents <= 0) return 100000;
  const power = 10 ** Math.floor(Math.log10(maxCents));
  const step = NICE_STEPS.find((s) => maxCents <= s * power) ?? 10;
  return Math.round(step * power);
}

// SVG y: 0 at the bottom, max at the top.
export function valueToY(cents: number, max: number, height: number): number {
  return height - (Math.min(Math.max(cents, 0), max) / max) * height;
}

export interface Run {
  points: MonthProjection[]; // consecutive months with a known mid
}
export interface Gap {
  startMonth: number;
  endMonth: number; // inclusive
}

const isKnown = (m: MonthProjection) => m.mid !== null && m.low !== null && m.high !== null;

// Known months become runs (the drawn line); unknown spans become gaps. Unknown is never drawn as $0.
export function buildRuns(months: MonthProjection[]): { runs: Run[]; gaps: Gap[] } {
  const runs: Run[] = [];
  const gaps: Gap[] = [];
  months.forEach((m, i) => {
    const prevKnown = i > 0 && isKnown(months[i - 1]);
    if (isKnown(m)) {
      if (prevKnown) runs[runs.length - 1].points.push(m);
      else runs.push({ points: [m] });
    } else if (i > 0 && !prevKnown) {
      gaps[gaps.length - 1].endMonth = m.month;
    } else {
      gaps.push({ startMonth: m.month, endMonth: m.month });
    }
  });
  return { runs, gaps };
}

// x range of a hatched gap column: halfway to the neighboring slot on each side.
export function gapExtent(gap: Gap, width: number): { x0: number; x1: number } {
  const months: readonly number[] = PROJECTION_MONTHS;
  const xs = months.map((m) => monthToX(m, width));
  const i = months.indexOf(gap.startMonth);
  const j = months.indexOf(gap.endMonth);
  const x0 = i === 0 ? 0 : (xs[i - 1] + xs[i]) / 2;
  const x1 = j === months.length - 1 ? width : (xs[j] + xs[j + 1]) / 2;
  return { x0, x1 };
}

// Mid at any month 1–60: exact on the timeline, straight line between two known neighbors, else unknown.
export function interpolateMid(months: MonthProjection[], month: number): number | null {
  if (month < 1 || month > 60) return null;
  const exact = months.find((m) => m.month === month);
  if (exact) return exact.mid;
  const before = [...months].reverse().find((m) => m.month < month);
  const after = months.find((m) => m.month > month);
  if (!before || !after || before.mid === null || after.mid === null) return null;
  return before.mid + ((after.mid - before.mid) * (month - before.month)) / (after.month - before.month);
}
