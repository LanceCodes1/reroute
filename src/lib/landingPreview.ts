import { DEMO_TRIO } from "@/data/seedData";
import { toProgramCard, type ProgramCard, type ProgramCardInput, type ProgramCardReport } from "@/lib/toProgramCard";

// The landing page is static (no clock during prerender). Seed exit dates are fixed and the trio has no recent exits,
// so its counts are the same on any later date (a test guards this).
export const PREVIEW_AS_OF = new Date("2026-12-07T00:00:00Z");

// U37 landing compare preview: the demo trio's sample numbers, through the same code as the program cards
// (formatPay, programOutcomes). Missing or retired programs are skipped, never invented.
export function landingPreview(programs: ProgramCardInput[], reports: ProgramCardReport[], now: Date): ProgramCard[] {
  return DEMO_TRIO.flatMap((id) => {
    const program = programs.find((p) => p.id === id && p.status === "active");
    return program ? [toProgramCard(program, reports.filter((r) => r.programId === id), now)] : [];
  });
}
