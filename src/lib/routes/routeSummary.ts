import type { Route, RouteEnding } from "./types";

export type RouteSummary = {
  totalCents: number;
  noIncomeMonths: number;
  ending: RouteEnding;
  monthsCovered: number;
  invalidMonths: number[];
};

// Invalid income counts as $0 (and is reported); months missing from the route are not counted as no-income.
export function routeSummary(route: Route): RouteSummary {
  const months = [...route.months].sort((a, b) => a.month - b.month);
  let totalCents = 0;
  let noIncomeMonths = 0;
  const invalidMonths: number[] = [];

  for (const m of months) {
    const valid = typeof m.incomeCents === "number" && Number.isInteger(m.incomeCents) && m.incomeCents >= 0;
    if (!valid) invalidMonths.push(m.month);
    const cents = valid ? m.incomeCents : 0;
    totalCents += cents;
    if (cents === 0) noIncomeMonths += 1;
  }

  const last = months[months.length - 1];
  const ending: RouteEnding = last?.kind === "job" ? "job" : last?.kind === "program" ? "in_training" : "no_job";

  return { totalCents, noIncomeMonths, ending, monthsCovered: months.length, invalidMonths };
}
