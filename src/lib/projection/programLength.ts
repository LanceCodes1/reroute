import type { ProjectionProgram } from "@/lib/projection/types";

// One month length everywhere, so a $600/week stipend and a $600/week job show the same monthly pay.
export const DAYS_PER_MONTH = 365 / 12;
const EPSILON = 1e-9; // guards ceil() against float noise (365 days must be exactly 12 months)

// How long a program runs, in months: "job" = ongoing from month 1; null = unknown (no length, or an impossible one).
export type ProgramLength = number | "job" | null;

// The one rule for program length (U46: shared by projectPath and Build my stack, never copied). A missing path type
// is a paid program; a length under one day is treated as missing.
export function programLengthMonths(p: Pick<ProjectionProgram, "pathType" | "durationDays">): ProgramLength {
  if ((p.pathType ?? "PAID_PROGRAM") === "JOB") return "job";
  if (p.durationDays === null || p.durationDays < 1) return null;
  return Math.ceil(p.durationDays / DAYS_PER_MONTH - EPSILON);
}
