import type { Program } from "@/generated/prisma/client";
import type { OutcomeInput } from "@/lib/programOutcomes";

// Path Builder projection contract. Code owns every number; Ari only explains them later.
// All money is integer cents per month. null means "unknown" (a missing input), never a guess.

export const PROJECTION_LABEL = "Projection from sample data — not a promise" as const;

// Year 1 month by month, then checkpoints at Years 2, 3 and 5.
export const PROJECTION_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 24, 36, 60] as const;

// Why a path is hidden. Hidden paths still show pay that doesn't depend on outcomes (program or job pay).
export const HIDDEN_REASON = {
  fewKnown: "Fewer than 3 known outcomes",
  retired: "Program is retired",
} as const;

export type StopType = "LEFT_EARLY" | "NO_JOB_YET" | "JOB_ENDED";
export type EffortLevel = "Light" | "Medium" | "Heavy";

export interface MonthProjection {
  month: number;
  low: number | null;
  mid: number | null;
  high: number | null;
}

// Where people tend to stop. UI shows "count of outOf" (no percentages); share is for sorting only.
export interface PathStop {
  type: StopType;
  month: number;
  count: number;
  outOf: number;
  share: number;
}

export interface PathEffort {
  level: EffortLevel | null;
  hoursPerWeek: number | null;
  weeks: number | null;
}

export interface PathProjection {
  programId: string;
  name: string;
  months: MonthProjection[];
  stops: PathStop[];
  effort: PathEffort;
  verification: "VERIFIED" | "UNVERIFIED";
  hidden: boolean; // true when fewer than 3 known answers (or the program is retired)
  hiddenReason?: string;
  label: typeof PROJECTION_LABEL;
}

// Program ids; more than one id means a tie. Empty when no path has the number.
export interface PathSummary {
  mostToday: string[];
  mostAtYear1: string[];
  mostAtYear5: string[];
}

// The Program fields the projection reads (nullable shapes straight from Prisma).
export type ProjectionProgram = Pick<
  Program,
  | "id"
  | "name"
  | "status"
  | "payType"
  | "payAmountCents"
  | "payMaxAmountCents"
  | "payPeriod"
  | "pathType"
  | "durationDays"
  | "totalHours"
  | "hoursPerWeek"
  | "firstPayAfterDays"
  | "wageAfterLowCents"
  | "wageAfterHighCents"
  | "hoursAfterPerWeek"
  | "yearlyGrowthBps"
  | "verificationStatus"
>;

// A report as the projection reads it: the outcome fields plus the two stop fields.
export type ProjectionReport = OutcomeInput & {
  leftEarlyMonth: number | null;
  jobEndedMonth: number | null;
};
