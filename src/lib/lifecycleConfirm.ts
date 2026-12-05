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

// Only "active" goes in the public-facing list; anything else lands in the retired section.
export function splitByStatus<T extends { status: string }>(programs: T[]): { active: T[]; retired: T[] } {
  const active: T[] = [];
  const retired: T[] = [];
  for (const p of programs) (p.status === "active" ? active : retired).push(p);
  return { active, retired };
}
