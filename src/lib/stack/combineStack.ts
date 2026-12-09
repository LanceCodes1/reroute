import type { ProgramLength } from "@/lib/projection/programLength";
import { PROJECTION_LABEL, type PathProjection } from "@/lib/projection/types";

export interface StackPick {
  programId: string;
  startMonth: number; // month since coming home, 1–12
}

export interface StackMonth {
  month: number;
  low: number | null;
  mid: number | null;
  high: number | null;
  source: string; // program id that pays this month, or "none" before A starts
  programMonth: number | null; // that program's own month
  alsoFrom?: { programId: string; programMonth: number }; // U46: overlap month, A's program pay added (absent otherwise)
}

// When a program ends, in months since coming home. A job never ends ("Ongoing"); unknown is never guessed.
export type ProgramEnd = { kind: "program"; month: number } | { kind: "job" } | { kind: "unknown" };

export const HAND_OFF_NOTE = "Reroute counts the first one's pay until the second starts." as const;

export type StackResult =
  | {
      ok: true;
      months: StackMonth[];
      handOffMonth: number; // B's start month ("B takes over from Month N" when they don't overlap)
      overlap: { from: number; to: number } | null; // U46: Year 1 months where both programs pay
      aEnds: ProgramEnd;
      bEnds: ProgramEnd;
      note: typeof HAND_OFF_NOTE | null; // A is a job or its length is unknown: today's hand-off, said plainly
      year1Total: number | null;
      zeroPayMonths: number | null;
      firstPaidMonth: number | "none" | null; // "none": every month known and $0; null: some month unknown
      label: typeof PROJECTION_LABEL;
    }
  | { ok: false; reason: "same_program" | "b_not_after_a" | "bad_start" | "unknown_program" };

const YEAR_ONE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const isStart = (n: number) => Number.isInteger(n) && n >= 1 && n <= 12;

const ends = (start: number, length: ProgramLength | undefined): ProgramEnd =>
  typeof length === "number" ? { kind: "program", month: start + length - 1 } : length === "job" ? { kind: "job" } : { kind: "unknown" };

// Stack (U18 hand-off, Lance Dec 6; U46 real stacking, Lance Dec 8): $0 before A starts, A's own months until B starts,
// then B's own months. From B's start, while A is still inside its own program length, A's PROGRAM pay is added to B's.
// A's after-program job projection is never added, so expected job pay is never counted twice. A job or an unknown
// length (or no lengths given) keeps the hand-off. Year 1 only; unknown stays unknown (either side unknown = unknown).
export function combineStack(a: StackPick, b: StackPick, paths: PathProjection[], lengths: Record<string, ProgramLength> = {}): StackResult {
  if (!isStart(a.startMonth) || !isStart(b.startMonth)) return { ok: false, reason: "bad_start" };
  if (a.programId === b.programId) return { ok: false, reason: "same_program" };
  if (b.startMonth <= a.startMonth) return { ok: false, reason: "b_not_after_a" };
  const pathA = paths.find((p) => p.programId === a.programId);
  const pathB = paths.find((p) => p.programId === b.programId);
  if (!pathA || !pathB) return { ok: false, reason: "unknown_program" };

  const aEnds = ends(a.startMonth, lengths[a.programId]);
  const bEnds = ends(b.startMonth, lengths[b.programId]);
  const overlap = aEnds.kind === "program" && aEnds.month >= b.startMonth ? { from: b.startMonth, to: Math.min(aEnds.month, 12) } : null;
  const valueOf = (path: PathProjection, programMonth: number) => path.months.find((x) => x.month === programMonth);
  const add = (x: number | null | undefined, y: number | null | undefined) => (x == null || y == null ? null : x + y);

  const months = YEAR_ONE.map((m): StackMonth => {
    if (m < a.startMonth) return { month: m, low: 0, mid: 0, high: 0, source: "none", programMonth: null };
    const [path, start] = m < b.startMonth ? [pathA, a.startMonth] : [pathB, b.startMonth];
    const programMonth = m - start + 1;
    const v = valueOf(path, programMonth);
    if (overlap && m >= overlap.from && m <= overlap.to) {
      const aMonth = m - a.startMonth + 1; // inside A's program length, so this is A's program pay
      const av = valueOf(pathA, aMonth);
      return {
        month: m,
        low: add(v?.low, av?.low),
        mid: add(v?.mid, av?.mid),
        high: add(v?.high, av?.high),
        source: path.programId,
        programMonth,
        alsoFrom: { programId: pathA.programId, programMonth: aMonth },
      };
    }
    return { month: m, low: v?.low ?? null, mid: v?.mid ?? null, high: v?.high ?? null, source: path.programId, programMonth };
  });

  // Summary numbers only when every month is known: unknown is never "unpaid" and never added in.
  const known = months.every((m) => m.mid !== null);
  const mids = months.map((m) => m.mid as number);
  return {
    ok: true,
    months,
    handOffMonth: b.startMonth,
    overlap,
    aEnds,
    bEnds,
    note: aEnds.kind === "program" ? null : HAND_OFF_NOTE,
    year1Total: known ? mids.reduce((s, v) => s + v, 0) : null,
    zeroPayMonths: known ? mids.filter((v) => v === 0).length : null,
    firstPaidMonth: known ? (months.find((m) => (m.mid as number) > 0)?.month ?? "none") : null,
    label: PROJECTION_LABEL,
  };
}

// Words for the first paid month: a known all-$0 year is a fact ("None in Year 1"), unknown is never guessed.
export function firstPaidLabel(v: number | "none" | null): string {
  if (v === null) return "Not enough info";
  if (v === "none") return "None in Year 1";
  return `Month ${v}`;
}
