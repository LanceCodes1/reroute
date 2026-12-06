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
}

export type StackResult =
  | {
      ok: true;
      months: StackMonth[];
      handOffMonth: number; // "B takes over from Month N"
      year1Total: number | null;
      zeroPayMonths: number | null;
      firstPaidMonth: number | "none" | null; // "none": every month known and $0; null: some month unknown
      label: typeof PROJECTION_LABEL;
    }
  | { ok: false; reason: "same_program" | "b_not_after_a" | "bad_start" | "unknown_program" };

const YEAR_ONE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const isStart = (n: number) => Number.isInteger(n) && n >= 1 && n <= 12;

// Hand-off stack (Lance, Dec 6, 2026): $0 before A starts, A's own months until B starts, then B's own months.
// Never adds two lines, so a program's expected job pay is never counted twice. Year 1 only; unknown stays unknown.
export function combineStack(a: StackPick, b: StackPick, paths: PathProjection[]): StackResult {
  if (!isStart(a.startMonth) || !isStart(b.startMonth)) return { ok: false, reason: "bad_start" };
  if (a.programId === b.programId) return { ok: false, reason: "same_program" };
  if (b.startMonth <= a.startMonth) return { ok: false, reason: "b_not_after_a" };
  const pathA = paths.find((p) => p.programId === a.programId);
  const pathB = paths.find((p) => p.programId === b.programId);
  if (!pathA || !pathB) return { ok: false, reason: "unknown_program" };

  const months = YEAR_ONE.map((m): StackMonth => {
    if (m < a.startMonth) return { month: m, low: 0, mid: 0, high: 0, source: "none", programMonth: null };
    const [path, start] = m < b.startMonth ? [pathA, a.startMonth] : [pathB, b.startMonth];
    const programMonth = m - start + 1;
    const v = path.months.find((x) => x.month === programMonth);
    return { month: m, low: v?.low ?? null, mid: v?.mid ?? null, high: v?.high ?? null, source: path.programId, programMonth };
  });

  // Summary numbers only when every month is known: unknown is never "unpaid" and never added in.
  const known = months.every((m) => m.mid !== null);
  const mids = months.map((m) => m.mid as number);
  return {
    ok: true,
    months,
    handOffMonth: b.startMonth,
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
