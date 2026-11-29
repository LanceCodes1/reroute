import { formatPay } from "@/lib/formatPay";
import { programOutcomes } from "@/lib/programOutcomes";
import { formatPacificDate } from "@/lib/formatPacificDate";
import { textOrNotListed, toPayInfo, type ProgramCardInput, type ProgramCardReport } from "@/lib/toProgramCard";

// Data only: the detail page owns the words. Conditions are three-state, as on the card.
export type ProgramDetailConditions =
  | { kind: "confirmed"; note: string | null }
  | { kind: "reported" }
  | { kind: "unknown" };

export interface ProgramDetailVerification {
  selfReported: number;
  navigatorVerified: number;
  orgConfirmed: number;
}

export type ProgramDetailOutcome =
  | {
      kind: "shown";
      jobCount: number;
      knownCount: number;
      unknownCount: number;
      tooEarlyCount: number;
      verification: ProgramDetailVerification;
      latestExit: string; // "Jul 2026"
    }
  | { kind: "hidden" }
  | { kind: "error" };

export interface ProgramDetail {
  id: string;
  name: string;
  orgName: string;
  area: string;
  shortDescription: string | null;
  duration: string;
  infoUrl: string | null;
  payText: string;
  conditions: ProgramDetailConditions;
  outcome: ProgramDetailOutcome;
  lastConfirmed: string | null; // "Nov 1, 2026"
}

// Maps the three-state conditions column to the detail data; a blank note reads as no note.
function toConditions(program: ProgramCardInput): ProgramDetailConditions {
  if (program.conditionsStatus === "confirmed") {
    return { kind: "confirmed", note: program.conditionsNote?.trim() || null };
  }
  if (program.conditionsStatus === "reported") return { kind: "reported" };
  return { kind: "unknown" };
}

// Pure: detail data for one program; only programOutcomes errors become { kind: "error" }.
export function toProgramDetail(
  program: ProgramCardInput,
  reports: ProgramCardReport[],
  now: Date,
): ProgramDetail {
  let outcome: ProgramDetailOutcome;
  try {
    const s = programOutcomes(reports, now);
    // Hidden summaries null every field; only a complete summary becomes "shown".
    outcome =
      s.hidden ||
      s.jobCount === null ||
      s.knownCount === null ||
      s.unknownCount === null ||
      s.tooEarlyCount === null ||
      s.verification === null ||
      s.latestExitDate === null
        ? { kind: "hidden" }
        : {
            kind: "shown",
            jobCount: s.jobCount,
            knownCount: s.knownCount,
            unknownCount: s.unknownCount,
            tooEarlyCount: s.tooEarlyCount,
            verification: {
              selfReported: s.verification.selfReported,
              navigatorVerified: s.verification.navigatorVerified,
              orgConfirmed: s.verification.orgConfirmed,
            },
            // Only the month is shown, so the latest exit reads as a range-free "Jul 2026".
            latestExit: formatPacificDate(s.latestExitDate, "month"),
          };
  } catch {
    // Same isolation as the card: a bad report row shows an error here, never a throw.
    outcome = { kind: "error" };
  }

  return {
    id: program.id,
    name: program.name,
    orgName: program.orgName,
    area: textOrNotListed(program.area),
    shortDescription: program.shortDescription,
    duration: textOrNotListed(program.duration),
    infoUrl: program.infoUrl,
    payText: formatPay(toPayInfo(program)),
    conditions: toConditions(program),
    outcome,
    lastConfirmed: program.lastConfirmedAt ? formatPacificDate(program.lastConfirmedAt, "day") : null,
  };
}
