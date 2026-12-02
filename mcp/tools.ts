import { comparePrograms, type Comparison } from "@/lib/comparePrograms";
import { matchSelection } from "@/lib/matchSelection";
import { parseCompareIds } from "@/lib/parseCompareIds";
import { PUBLIC_PROGRAM_WHERE } from "@/lib/programVisibility";
import { toProgramCard, type ProgramCard, type ProgramCardInput, type ProgramCardReport } from "@/lib/toProgramCard";
import { toProgramDetail, type ProgramDetail } from "@/lib/toProgramDetail";

export const SAMPLE_LABEL = "Sample data, not real opportunities.";

// A program row with all of its reports; programOutcomes keeps only approved ones.
export type ProgramWithReports = ProgramCardInput & { reports: ProgramCardReport[] };

// Defensive second filter, same rule as the queries (PUBLIC_PROGRAM_WHERE).
const isPublic = (p: ProgramCardInput) => p.status === PUBLIC_PROGRAM_WHERE.status;

export interface ListProgramsResult {
  label: string;
  programs: ProgramCard[];
}

// Same card data as /programs: pay text from formatPay, outcome from programOutcomes.
export function listProgramsResult(programs: ProgramWithReports[], now: Date): ListProgramsResult {
  const cards = programs
    .filter(isPublic)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((p) => toProgramCard(p, p.reports, now));
  return { label: SAMPLE_LABEL, programs: cards };
}

export type GetProgramResult =
  | { label: string; found: true; program: ProgramDetail }
  | { label: string; found: false; message: string };

// Same detail data as /programs/[id]; retired or unknown ids are "not found".
export function getProgramResult(program: ProgramWithReports | null, now: Date): GetProgramResult {
  if (!program || !isPublic(program)) {
    return { label: SAMPLE_LABEL, found: false, message: "No active program with that id." };
  }
  return { label: SAMPLE_LABEL, found: true, program: toProgramDetail(program, program.reports, now) };
}

export type CompareProgramsResult =
  | { label: string; kind: "ok"; comparison: Comparison; missingCount: number; extraCount: number }
  | { label: string; kind: "empty"; message: string; missingCount: number; extraCount: number }
  | { label: string; kind: "unavailable"; message: string };

// Mirrors loadComparison: same parsing, same ordering, same 2–3 rule, same "unavailable" guard.
export function compareProgramsResult(
  rawIds: string[],
  rows: ProgramWithReports[],
  now: Date,
): CompareProgramsResult {
  const { ids, extraCount } = parseCompareIds(rawIds);
  const { ordered, missingCount } = matchSelection(ids, rows.filter(isPublic));

  if (ordered.length < 2) {
    return {
      label: SAMPLE_LABEL,
      kind: "empty",
      message: "Pick 2 or 3 active programs to compare.",
      missingCount,
      extraCount,
    };
  }
  try {
    return { label: SAMPLE_LABEL, kind: "ok", comparison: comparePrograms(ordered, now), missingCount, extraCount };
  } catch {
    return { label: SAMPLE_LABEL, kind: "unavailable", message: "Comparison unavailable right now." };
  }
}

// Ids the compare tool should load: parsed exactly as the site parses ?ids.
export function compareIdsToLoad(rawIds: string[]): string[] {
  return parseCompareIds(rawIds).ids;
}
