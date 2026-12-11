import type { OutcomeReport, Program } from "@/generated/prisma/client";
import { formatPay, type PayInfo } from "@/lib/formatPay";
import { programOutcomes } from "@/lib/programOutcomes";

// Card data only: the card component owns the words. Evidence is hidden below 3 known answers.
export type ProgramCardOutcome =
  | { kind: "shown"; jobCount: number; knownCount: number }
  | { kind: "hidden" }
  | { kind: "error" };

export interface ProgramCard {
  id: string;
  name: string;
  orgName: string;
  area: string;
  payText: string;
  outcome: ProgramCardOutcome;
}

// Accepts DB rows and seed rows alike (seed rows omit the timestamps).
export type ProgramCardInput = Omit<Program, "createdAt" | "updatedAt">;
export type ProgramCardReport = Omit<OutcomeReport, "createdAt">;

// Database nulls become undefined, the shape formatPay expects.
// Reads only the pay fields (Flyer Drop v2's waiting list passes just those).
export type PayFieldsInput = Pick<
  ProgramCardInput,
  "payType" | "payAmountCents" | "payMaxAmountCents" | "payPeriod" | "payMilestones" | "payItems" | "payExtras" | "conditionsStatus"
>;
export function toPayInfo(program: PayFieldsInput): PayInfo {
  return {
    type: program.payType,
    amountCents: program.payAmountCents ?? undefined,
    maxAmountCents: program.payMaxAmountCents ?? undefined,
    period: program.payPeriod ?? undefined,
    milestones: program.payMilestones ?? undefined,
    items: program.payItems,
    extras: program.payExtras,
    conditions: program.conditionsStatus,
  };
}

// Missing or blank text reads "Not listed" so the card never shows an empty line.
export function textOrNotListed(text: string | null): string {
  const trimmed = text?.trim();
  return trimmed ? trimmed : "Not listed";
}

// Pure: formats pay and outcome for one card; only programOutcomes errors become { kind: "error" }.
export function toProgramCard(
  program: ProgramCardInput,
  reports: ProgramCardReport[],
  now: Date,
): ProgramCard {
  let outcome: ProgramCardOutcome;
  try {
    const summary = programOutcomes(reports, now);
    // Hidden summaries null every count, so only a real pair of numbers becomes "shown".
    outcome =
      summary.hidden || summary.jobCount === null || summary.knownCount === null
        ? { kind: "hidden" }
        : { kind: "shown", jobCount: summary.jobCount, knownCount: summary.knownCount };
  } catch {
    // A bad report row must not take down the whole list; only this card shows the error.
    outcome = { kind: "error" };
  }

  return {
    id: program.id,
    name: program.name,
    orgName: program.orgName,
    area: textOrNotListed(program.area),
    payText: formatPay(toPayInfo(program)),
    outcome,
  };
}
