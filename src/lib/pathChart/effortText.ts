import type { PathEffort } from "@/lib/projection/types";

// Missing parts say so; nothing is guessed.
export function formatEffort(e: PathEffort): string {
  if (e.level === null && e.hoursPerWeek === null && e.weeks === null) return "Effort not specified";
  return [
    e.hoursPerWeek === null ? "Hours not specified" : `${e.hoursPerWeek} ${e.hoursPerWeek === 1 ? "hr" : "hrs"}/week`,
    e.weeks === null ? "Length not specified" : `${e.weeks} ${e.weeks === 1 ? "week" : "weeks"}`,
    e.level ?? "Level not specified",
  ].join(" · ");
}

export function effortBadge(e: PathEffort): string {
  return e.level ?? "Not specified";
}
