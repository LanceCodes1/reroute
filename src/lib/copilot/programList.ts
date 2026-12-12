import { paysEarly, type PaysEarlyInput } from "@/lib/paysEarly";
import type { NamedProgram } from "./matchPrograms";

// What the model is given for each program: id, name and one yes/no flag. Never days, amounts or dates.
export function toCopilotProgram(row: { id: string; name: string } & PaysEarlyInput): NamedProgram {
  return { id: row.id, name: row.name, paysEarly: paysEarly(row) };
}
