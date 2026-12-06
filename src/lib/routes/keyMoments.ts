import { routeSummary } from "./routeSummary";
import type { Route, RouteEnding, RouteMonth } from "./types";

export type KeyMomentType = "ending" | "first_job" | "first_gap" | "biggest_change" | "start";
export type KeyMoment = { month: number; type: KeyMomentType; label: string; incomeCents: number; note: string };

const MAX_MOMENTS = 3;

const ENDING_LABEL: Record<RouteEnding, string> = {
  job: "Ends the year in a steady job",
  no_job: "Ends the year with no job",
  in_training: "Ends the year still in training",
};

const START_LABEL: Record<RouteMonth["kind"], string> = {
  program: "First month home: starts a program",
  job: "First month home: starts a job",
  none: "First month home: no income yet",
};

// Same rule as routeSummary: invalid income counts as $0.
const cents = (m: RouteMonth) => (Number.isInteger(m.incomeCents) && m.incomeCents >= 0 ? m.incomeCents : 0);

// The 3 turning points of a route, picked by fixed rules from its own months (labels are words; amounts and notes
// are copied from the route). Priority: how it ended → first job → first $0 month → biggest month-to-month change
// (earliest on a tie) → the first month home. One moment per month; fewer than 3 if the data has fewer.
export function keyMoments(route: Route): KeyMoment[] {
  const months = [...route.months].sort((a, b) => a.month - b.month);
  if (months.length === 0) return [];

  const picked = new Map<number, Omit<KeyMoment, "incomeCents" | "note">>();
  const pick = (m: RouteMonth | undefined, type: KeyMomentType, label: string) => {
    if (!m || picked.size >= MAX_MOMENTS || picked.has(m.month)) return;
    picked.set(m.month, { month: m.month, type, label });
  };

  pick(months[months.length - 1], "ending", ENDING_LABEL[routeSummary(route).ending]);
  pick(months.find((m) => m.kind === "job"), "first_job", "Starts a job");
  pick(months.find((m) => cents(m) === 0), "first_gap", "First month with no income");

  let change: { m: RouteMonth; delta: number } | null = null;
  for (let i = 1; i < months.length; i++) {
    const delta = cents(months[i]) - cents(months[i - 1]);
    if (delta === 0 || picked.has(months[i].month)) continue;
    if (!change || Math.abs(delta) > Math.abs(change.delta)) change = { m: months[i], delta };
  }
  if (change) pick(change.m, "biggest_change", change.delta > 0 ? "Biggest jump in income" : "Biggest drop in income");

  pick(months[0], "start", START_LABEL[months[0].kind]);

  return [...picked.values()]
    .sort((a, b) => a.month - b.month)
    .map((k) => {
      const src = months.find((m) => m.month === k.month)!;
      return { ...k, incomeCents: src.incomeCents, note: src.note };
    });
}
