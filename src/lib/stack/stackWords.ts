import type { ProgramEnd } from "@/lib/stack/combineStack";

// U46 Build my stack words (Lance, Dec 8): plain, never scary, never a ranking or a promise. Code owns the numbers.

const months = (from: number, to: number) => (from === to ? `Month ${from}` : `Months ${from}–${to}`);

export const EXAMPLE_LINE = "Example: the check now, plus training that can lead to a job. It's your call." as const;

export const AFTER_TRAINING_NOTE =
  "After training, the amounts are a projection based on what people reported: who got a job and what it paid. It isn't a paycheck." as const;

// "CashOut Crew ends in Month 2." A job is ongoing; an unknown end is said plainly, never guessed.
export function endLine(name: string, end: ProgramEnd): string {
  if (end.kind === "job") return `${name}: Ongoing.`;
  if (end.kind === "unknown") return `${name}: end month not listed.`;
  return end.month > 12 ? `${name} ends in Month ${end.month}, after Year 1.` : `${name} ends in Month ${end.month}.`;
}

// Overlap: name the months and ask them to check the schedules. Hours are added only when both are known.
// Never says the schedules do or don't fit.
export function overlapLines(overlap: { from: number; to: number } | null, hoursA: number | null, hoursB: number | null): string[] {
  if (!overlap) return [];
  const lines = [`${months(overlap.from, overlap.to)}: both programs at once. Check that the schedules fit.`];
  if (hoursA !== null && hoursB !== null) lines.push(`Together, about ${Math.round(hoursA + hoursB)} hours a week.`);
  return lines;
}

// "Peer Support starts in Month 2, while CashOut Crew is still running." / "Night Aide takes over from Month 3."
export function handOffLine(aName: string, bName: string, startMonth: number, overlap: { from: number; to: number } | null): string {
  return overlap ? `${bName} starts in Month ${startMonth}, while ${aName} is still running.` : `${bName} takes over from Month ${startMonth}.`;
}

type MonthLike = { month: number; mid: number | null; source: string; programMonth: number | null };

// Runs of known $0 months as plain lines: "Months 3–7: $0 while you train. Plan for this stretch." A month is "while
// you train" when it is inside the paying program's own length. Months before anything starts and unknown months
// are left out (unknown is never called $0).
export function zeroStretchLines(list: MonthLike[], lengths: Record<string, number | "job" | null>): string[] {
  const lines: string[] = [];
  let run: { from: number; to: number; training: boolean } | null = null;
  const flush = () => {
    if (run) lines.push(`${months(run.from, run.to)}: $0${run.training ? " while you train" : ""}. Plan for this stretch.`);
    run = null;
  };
  for (const m of [...list].sort((x, y) => x.month - y.month)) {
    if (m.mid !== 0 || m.source === "none") {
      flush();
      continue;
    }
    const len = lengths[m.source];
    const training = typeof len === "number" && m.programMonth !== null && m.programMonth <= len;
    if (run && run.training === training && run.to === m.month - 1) run.to = m.month;
    else {
      flush();
      run = { from: m.month, to: m.month, training };
    }
  }
  flush();
  return lines;
}
