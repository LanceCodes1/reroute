import { startOfPacificDay } from "@/lib/startOfPacificDay";

export type RawReportInput = Record<string, string | undefined>;
export type ReportJobOutcome = "yes" | "no" | "unknown";
export type ReportData = { programId: string; exitDate: Date; jobWithin90Days: ReportJobOutcome };
export type ReportErrors = Partial<Record<"programId" | "exitMonth" | "jobWithin90Days", string>>;
export type ReportValidation = { ok: true; data: ReportData } | { ok: false; errors: ReportErrors };

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
const EARLIEST_MONTH = 2000 * 12; // 2000-01, as a month index
const MAX_ID_LENGTH = 100;
const JOB_OUTCOMES: readonly string[] = ["yes", "no", "unknown"];

const PACIFIC_MONTH = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "numeric",
});

// Month index (year*12 + month-1) of the Pacific calendar month containing `date`.
function pacificMonthIndex(date: Date): number {
  const parts = PACIFIC_MONTH.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return get("year") * 12 + get("month") - 1;
}

// Last instant of the Pacific month: Pacific midnight on the 1st of the next month, minus 1 ms.
// Rounding up means a report can never reach its 90-day window early.
function endOfPacificMonth(monthIndex: number): Date {
  const next = monthIndex + 1;
  const noonUtcOnFirst = new Date(Date.UTC(Math.floor(next / 12), next % 12, 1, 12));
  return new Date(startOfPacificDay(noonUtcOnFirst).getTime() - 1);
}

// Builds the stored fields from untrusted form input; anything else in `raw` is ignored.
export function validateReportInput(raw: RawReportInput, now: Date): ReportValidation {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new Error("validateReportInput: now is not a valid Date");
  }
  const errors: ReportErrors = {};

  const programId = (raw.programId ?? "").trim();
  if (!programId || programId.length > MAX_ID_LENGTH) errors.programId = "Program is missing.";

  let exitDate: Date | null = null;
  const match = MONTH.exec((raw.exitMonth ?? "").trim());
  if (!match) {
    errors.exitMonth = "Choose the month and year you left.";
  } else {
    const index = Number(match[1]) * 12 + Number(match[2]) - 1;
    if (index < EARLIEST_MONTH) errors.exitMonth = "Choose a month from 2000 or later.";
    else if (index > pacificMonthIndex(now)) errors.exitMonth = "That month hasn't happened yet.";
    else exitDate = endOfPacificMonth(index);
  }

  const job = raw.jobWithin90Days ?? "";
  if (!JOB_OUTCOMES.includes(job)) errors.jobWithin90Days = "Choose Yes, No, or Not sure.";

  if (Object.keys(errors).length > 0 || !exitDate) return { ok: false, errors };
  return { ok: true, data: { programId, exitDate, jobWithin90Days: job as ReportJobOutcome } };
}
