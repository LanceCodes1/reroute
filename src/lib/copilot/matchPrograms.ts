import { MAX_PICKS } from "@/lib/comparePick";

export type NamedProgram = { id: string; name: string; paysEarly?: boolean };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const STOP = new Set(["the", "a", "an", "and", "program", "programs", "please", "at", "of", "my"]);
const tokens = (s: string) => norm(s).split(" ").filter((t) => t.length >= 2 && !STOP.has(t));

// Names the model gives are matched here, on the server, against ACTIVE programs only. Exact name (or id) first; otherwise
// the one program whose words contain every word given. Two candidates is "unknown", never a guess.
export function matchPrograms(names: unknown, programs: NamedProgram[]): { ids: string[]; unknown: string[] } {
  const ids: string[] = [];
  const unknown: string[] = [];
  if (!Array.isArray(names)) return { ids, unknown };
  for (const raw of names) {
    if (typeof raw !== "string" || raw.trim() === "") continue;
    const byId = programs.find((p) => p.id === raw.trim());
    const wanted = norm(raw);
    const exact = programs.filter((p) => norm(p.name) === wanted);
    let found: NamedProgram | undefined = byId ?? (exact.length === 1 ? exact[0] : undefined);
    if (!found && exact.length === 0) {
      const q = tokens(raw);
      if (q.length > 0) {
        const hits = programs.filter((p) => {
          const words = tokens(p.name);
          return q.every((t) => words.some((w) => w.includes(t)));
        });
        if (hits.length === 1) found = hits[0];
      }
    }
    if (found) {
      if (!ids.includes(found.id) && ids.length < MAX_PICKS) ids.push(found.id);
    } else {
      unknown.push(raw.trim().slice(0, 60));
    }
  }
  return { ids, unknown };
}
