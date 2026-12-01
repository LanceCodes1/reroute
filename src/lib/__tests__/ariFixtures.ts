import { SEED_PROGRAMS, SEED_REPORTS } from "@/data/seedData";
import { comparePrograms, type CompareInput, type Comparison } from "@/lib/comparePrograms";

// Same fixed clock as the comparePrograms tests, so the seed outcomes are stable.
export const NOW = new Date("2026-11-24T00:00:00Z");

export const TRIO_IDS = ["prog-cashout-crew", "prog-gold-coast-solar", "prog-big-rig-academy"];
// Next Level Tech is hidden (2 matured answers); Gold Coast shows 8 of 10.
export const HIDDEN_PAIR_IDS = ["prog-next-level-tech", "prog-gold-coast-solar"];

function seedInput(id: string): CompareInput {
  const row = SEED_PROGRAMS.find((p) => p.id === id);
  if (!row) throw new Error(`seed program ${id} is missing`);
  return { ...row, reports: SEED_REPORTS.filter((r) => r.programId === id) };
}

export function seedComparison(ids: string[]): Comparison {
  return comparePrograms(ids.map(seedInput), NOW);
}
