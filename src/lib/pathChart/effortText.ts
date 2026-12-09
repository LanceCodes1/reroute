import { EFFORT_HEAVY_FROM, EFFORT_MEDIUM_FROM } from "@/lib/projection/projectPath";
import type { PathEffort } from "@/lib/projection/types";

// U44: the key under the Path Builder chart, built from the code's own cutoffs (fractional hours: "under 35", not "34").
export const EFFORT_KEY =
  `Time it takes: Light is under ${EFFORT_MEDIUM_FROM} hours a week, Medium is ${EFFORT_MEDIUM_FROM} to under ${EFFORT_HEAVY_FROM}, ` +
  `Heavy is ${EFFORT_HEAVY_FROM} or more. For a program shorter than a week, its total hours decide the level.`;

// Missing parts say so; nothing is guessed. Hours show whole numbers; a JOB has no set length ("Ongoing").
export function formatEffort(e: PathEffort, pathType?: string | null): string {
  const isJob = pathType === "JOB";
  if (!isJob && e.level === null && e.hoursPerWeek === null && e.weeks === null) return "Effort not specified";
  const hours = e.hoursPerWeek === null ? null : Math.round(e.hoursPerWeek);
  return [
    hours === null ? "Hours not specified" : `${hours} ${hours === 1 ? "hr" : "hrs"}/week`,
    e.weeks !== null ? `${e.weeks} ${e.weeks === 1 ? "week" : "weeks"}` : isJob ? "Ongoing" : "Length not specified",
    e.level ?? "Level not specified",
  ].join(" · ");
}

export function effortBadge(e: PathEffort): string {
  return e.level ?? "Not specified";
}
