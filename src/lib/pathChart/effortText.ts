import type { PathEffort } from "@/lib/projection/types";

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
