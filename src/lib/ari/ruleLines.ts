import type { AriInput } from "@/lib/ari/ariInput";

// Code owns the rules (U33c): Ari never sees them; the server passes each program's rule on word for word.
// No rule (or no details), no entry.
export function ruleLines(input: AriInput): Record<string, string> {
  return Object.fromEntries(input.programs.flatMap((p) => (p.details?.rules ? [[p.id, p.details.rules]] : [])));
}
