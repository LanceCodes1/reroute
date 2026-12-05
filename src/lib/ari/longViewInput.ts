import type { PathBuilderData } from "@/lib/loadComparison";
import { formatEffort } from "@/lib/pathChart/effortText";
import { formatMoneyCents } from "@/lib/pathChart/formatMoney";
import { ifHiredNote } from "@/lib/pathChart/pathTypeNote";
import { formatMonthLabel, stopTableLine } from "@/lib/pathChart/stopLabels";
import type { PathProjection } from "@/lib/projection/types";

export interface LongViewStop {
  text: string; // "3 of 11 left early, Month 1"
  count: number;
  outOf: number;
  month: number;
}

export interface LongViewPath {
  id: string;
  name: string;
  ifHired: boolean; // JOB paths skip the hire rate
  hidden: boolean;
  hiddenReason: string | null;
  today: string | null; // "$3,800/month" (Month 1)
  year1Total: string | null; // "$45,600" (Months 1–12; null if any month is unknown)
  year5: string | null; // "$4,500/month"
  zeroPayMonths: number | null; // Year 1 months at $0; null if any Year 1 month is unknown
  firstPaidMonth: string | null; // "Month 3"; null if any Year 1 month is unknown
  stops: LongViewStop[];
  effort: string;
}

export interface LongView {
  paths: LongViewPath[];
  summary: string[]; // summary-row wording: "Most today: CashOut Crew, $3,802/month"
}

const YEAR_ONE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const midAt = (p: PathProjection, month: number) => p.months.find((m) => m.month === month)?.mid ?? null;
const perMonth = (cents: number | null) => (cents === null ? null : `${formatMoneyCents(cents)}/month`);

function yearOneTotal(p: PathProjection): number | null {
  let total = 0;
  for (const m of YEAR_ONE) {
    const v = midAt(p, m);
    if (v === null) return null;
    total += v;
  }
  return total;
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// Server-computed long view for Ari: every number is formatted here from the projection, never by Ari.
export function toLongView(data: PathBuilderData): LongView {
  const nameOf = (p: PathProjection) => (ifHiredNote(data.pathTypes[p.programId]) ? `${p.name} (if hired)` : p.name);

  const paths = data.paths.map((p): LongViewPath => {
    const known = YEAR_ONE.map((m) => midAt(p, m)).filter((v): v is number => v !== null);
    // Any unknown Year 1 month: the $0 count and first paid month are unknown too (never "pays from Month 1" by guess).
    const yearOneKnown = known.length === YEAR_ONE.length;
    // First paid month counts only if every month before it is known: unknown is never "unpaid".
    const firstUnsettled = p.months.find((m) => m.mid === null || m.mid > 0);
    const firstPaid = firstUnsettled && firstUnsettled.mid !== null ? firstUnsettled : undefined;
    return {
      id: p.programId,
      name: p.name,
      ifHired: ifHiredNote(data.pathTypes[p.programId]) !== null,
      hidden: p.hidden,
      hiddenReason: p.hidden ? (p.hiddenReason ?? null) : null,
      today: perMonth(midAt(p, 1)),
      year1Total: (() => {
        const t = yearOneTotal(p);
        return t === null ? null : formatMoneyCents(t);
      })(),
      year5: perMonth(midAt(p, 60)),
      zeroPayMonths: yearOneKnown ? known.filter((v) => v === 0).length : null,
      firstPaidMonth: yearOneKnown && firstPaid ? formatMonthLabel(firstPaid.month) : null,
      stops: p.hidden ? [] : p.stops.map((s) => ({ text: stopTableLine(s), count: s.count, outOf: s.outOf, month: s.month })),
      effort: formatEffort(p.effort, data.pathTypes[p.programId]),
    };
  });

  // Summary row: names (ties listed) and the amount they share, worded exactly like the chart's summary row.
  const line = (label: string, ids: string[], amount: (p: PathProjection) => string | null) => {
    const winners = ids.map((id) => data.paths.find((p) => p.programId === id)).filter((p): p is PathProjection => !!p);
    if (winners.length === 0) return `${label}: Not enough info`;
    const value = amount(winners[0]);
    return `${label}: ${joinNames(winners.map(nameOf))}${value ? `, ${value}` : ""}`;
  };
  const summary = [
    line("Most today", data.summary.mostToday, (p) => perMonth(midAt(p, 1))),
    line("Most over Year 1", data.summary.mostAtYear1, (p) => {
      const t = yearOneTotal(p);
      return t === null ? null : formatMoneyCents(t);
    }),
    line("Most at Year 5", data.summary.mostAtYear5, (p) => perMonth(midAt(p, 60))),
  ];

  return { paths, summary };
}
