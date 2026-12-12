import type { PathStop } from "@/lib/projection/types";

// The chart's row label for the stops lane (Lance, Dec 11; was "Stops"). One line, in the chart's left margin.
export const STOPS_LANE_LABEL = "Where people stopped";

const STOP_TEXT: Record<PathStop["type"], string> = {
  LEFT_EARLY: "left early here",
  NO_JOB_YET: "had no job yet here",
  JOB_ENDED: "had a job end here",
};

// Counts only, never a percent.
export function stopLine(stop: PathStop): string {
  return `${stop.count} of ${stop.outOf} ${STOP_TEXT[stop.type]}`;
}

const TABLE_TEXT: Record<PathStop["type"], string> = {
  LEFT_EARLY: "left early",
  NO_JOB_YET: "had no job yet",
  JOB_ENDED: "had a job end",
};

// Same counts for the screen-reader table: "2 of 8 left early, Month 2".
export function stopTableLine(stop: PathStop): string {
  return `${stop.count} of ${stop.outOf} ${TABLE_TEXT[stop.type]}, ${formatMonthLabel(stop.month)}`;
}

export function formatMonthLabel(month: number): string {
  if (month === 24) return "Year 2";
  if (month === 36) return "Year 3";
  if (month === 60) return "Year 5";
  return `Month ${month}`;
}

export interface StopGroup {
  month: number;
  heading: string;
  lines: string[];
}

// One marker per month; several stop types at that month share one tooltip.
export function groupStops(stops: PathStop[]): StopGroup[] {
  const byMonth = new Map<number, PathStop[]>();
  for (const s of stops) byMonth.set(s.month, [...(byMonth.get(s.month) ?? []), s]);
  return [...byMonth.entries()]
    .sort(([a], [b]) => a - b)
    .map(([month, list]) => ({ month, heading: formatMonthLabel(month), lines: list.map(stopLine) }));
}
