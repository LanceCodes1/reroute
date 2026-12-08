import type { Route } from "./types";

// U47 turning points (Lance, Dec 8): three per road, chosen by Lance by label and month. The amount, note and programs
// are read from that month of the route data, word for word; only the label and a short line for the closed card are
// written here. Plain words: needing money is a good reason, no ranking, no promises.
type Pick = { month: number; label: string; short: string };

export const TURNING_POINTS: Record<string, Pick[]> = {
  "stipend-chaser": [
    { month: 3, label: "Got stuck", short: "Between programs, with rent due." },
    { month: 4, label: "Pivoted", short: "Moved to a program that paid more." },
    { month: 7, label: "What came next", short: "Stepped away from the program." },
  ],
  "slow-and-steady": [
    { month: 1, label: "Money was tight", short: "Lower pay while she trained." },
    { month: 5, label: "Kept going", short: "Stayed with the fellowship." },
    { month: 7, label: "What came next", short: "Moved from training to a job." },
  ],
  "smart-stacker": [
    { month: 1, label: "Needed cash now", short: "Took a quick paid program first." },
    { month: 2, label: "Pivoted", short: "Started longer training as the first ended." },
    { month: 8, label: "What came next", short: "Moved from training to a job." },
  ],
};

export type TurningPoint = Pick & { incomeCents: number; note: string; programIds: string[] };

// The road's turning points with that month's own amount, note and programs. A month missing from the data is skipped.
export function turningPoints(route: Route): TurningPoint[] {
  return (TURNING_POINTS[route.id] ?? []).flatMap((p) => {
    const m = route.months.find((x) => x.month === p.month);
    return m ? [{ ...p, incomeCents: m.incomeCents, note: m.note, programIds: m.programIds }] : [];
  });
}

// Tomas's road ends with no steady job (his Month 12 note), said plainly under the cards. Other roads: none.
export function yearEndLine(route: Route): string | null {
  if (route.id !== "stipend-chaser") return null;
  const last = route.months.find((m) => m.month === 12);
  return last && last.kind === "none" && /no steady job/i.test(last.note) ? "He ends the year with no steady job yet." : null;
}
