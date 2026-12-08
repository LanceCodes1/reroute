// U31c: one deadline for all of Ask Ari, so a visitor gets Ari or the backup well before Vercel's 30 s limit.
export const ACTION_DEADLINE_MS = 24_000;

// Names the step that was still running when the deadline passed (load, auth, reserve, count).
export class ActionDeadline extends Error {
  name = "ActionDeadline";
  constructor(readonly step: string) {
    super(step);
  }
}

// The step's result, or ActionDeadline once deadlineAt passes. A step that finishes later is ignored.
export function beforeDeadline<T>(work: Promise<T>, deadlineAt: number, step: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ActionDeadline(step)), Math.max(0, deadlineAt - Date.now()));
  });
  return Promise.race([work, expired]).finally(() => clearTimeout(timer));
}
