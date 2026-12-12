// One shared rule for "pays early" (Lance, Dec 12): a job, or a paid program whose first pay comes within 30 days.
// Unknown or missing values are false (never a guess), and only active programs count.
export type PaysEarlyInput = { status?: string | null; pathType?: string | null; firstPayAfterDays?: number | null };

export const PAYS_EARLY_DAYS = 30;

export function paysEarly(p: PaysEarlyInput): boolean {
  if (p.status !== "active") return false;
  if (p.pathType === "JOB") return true;
  return p.pathType === "PAID_PROGRAM" && typeof p.firstPayAfterDays === "number" && p.firstPayAfterDays <= PAYS_EARLY_DAYS;
}
