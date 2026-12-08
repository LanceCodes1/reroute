import { DEMO_TRIO } from "@/data/seedData";
import { toProgramCard, type ProgramCard, type ProgramCardInput, type ProgramCardReport } from "@/lib/toProgramCard";

// U37 landing compare preview: the demo trio's sample numbers, through the same code as the program cards
// (formatPay, programOutcomes). Missing or retired programs are skipped, never invented.
export function landingPreview(programs: ProgramCardInput[], reports: ProgramCardReport[], now: Date): ProgramCard[] {
  return DEMO_TRIO.flatMap((id) => {
    const program = programs.find((p) => p.id === id && p.status === "active");
    return program ? [toProgramCard(program, reports.filter((r) => r.programId === id), now)] : [];
  });
}
