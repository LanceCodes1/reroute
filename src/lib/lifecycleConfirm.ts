// Safety rules for Retire / Un-retire (Dec 4 incident: a double-click undid a retire).

export const CONFIRM_DELAY_MS = 400;

// The "Yes" step ignores clicks until the delay passes, so the second half of a double-click can't confirm.
export function confirmReady(armedAt: number | null, now: number): boolean {
  if (armedAt === null) return false;
  return now - armedAt >= CONFIRM_DELAY_MS;
}

// Server-side gate: only the second-step button sends confirm=yes, exactly once.
export function isConfirmed(formData: FormData): boolean {
  const values = formData.getAll("confirm");
  return values.length === 1 && values[0] === "yes";
}

// Three lists on Admin · Navigator. Only "active" is public. "pending" (a participant's flyer) waits in its own list
// and is never shown beside Un-retire (Flyer Drop v2). Anything else, including an unknown status, is retired.
export function splitByStatus<T extends { status: string }>(programs: T[]): { active: T[]; waiting: T[]; retired: T[] } {
  const active: T[] = [];
  const waiting: T[] = [];
  const retired: T[] = [];
  for (const p of programs) (p.status === "active" ? active : p.status === "pending" ? waiting : retired).push(p);
  return { active, waiting, retired };
}
