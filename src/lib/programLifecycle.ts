import { allowed } from "@/lib/programActions";
import { isDemoProgram } from "@/lib/demoProps";

export type LifecycleDeps = {
  // Returns Clerk publicMetadata for the current caller, or null when signed out.
  getMetadata: () => Promise<unknown>;
  // The caller's Clerk user id, or null when signed out. Un-retire needs it: nobody revives their own submission.
  getUserId: () => Promise<string | null>;
  // No delete here on purpose: programs are only ever retired, never removed.
  db: {
    exists: (id: string) => Promise<boolean>;
    setStatus: (id: string, status: "active" | "retired") => Promise<unknown>;
    setConfirmedAt: (id: string, at: Date) => Promise<unknown>;
    // Conditional: retired → active only when not sent by callerId (see unretireWhere). Returns rows changed, 0 or 1.
    activateRetired: (id: string, callerId: string) => Promise<number>;
    findStatus: (id: string) => Promise<{ status: string; submittedBy: string | null } | null>;
  };
};

export type LifecycleResult =
  | { ok: true; id: string }
  | { ok: false; forbidden: true }
  | { ok: false; notFound: true }
  | { ok: false; notRetired: true }
  | { ok: false; ownSubmission: true }
  | { ok: false; demo: true };

// Role check first, then existence, then one write; same shape for all three actions.
async function run(
  deps: LifecycleDeps,
  id: string,
  write: (db: LifecycleDeps["db"]) => Promise<unknown>,
): Promise<LifecycleResult> {
  if (!(await allowed(deps))) return { ok: false, forbidden: true };
  if (!(await deps.db.exists(id))) return { ok: false, notFound: true };
  await write(deps.db);
  return { ok: true, id };
}

// Demo Day prop: Retire on it is refused after the role check, with no database call.
export async function retireProgram(deps: LifecycleDeps, id: string): Promise<LifecycleResult> {
  if (!(await allowed(deps))) return { ok: false, forbidden: true };
  if (isDemoProgram(id)) return { ok: false, demo: true };
  return run(deps, id, (db) => db.setStatus(id, "retired"));
}

// Flyer Drop v2: the filter for the one un-retire write. Retired only, so a pending flyer can't go live this way, and
// never the caller's own submission. A null sender (every program a navigator added) must match too: in SQL,
// "submittedBy <> x" is not true for NULL, so the null case is spelled out.
export function unretireWhere(id: string, callerId: string) {
  return { id, status: "retired" as const, OR: [{ submittedBy: null }, { submittedBy: { not: callerId } }] };
}

// Role, caller id, existence, then one conditional write. If nothing changed, say why without writing anything.
export async function unretireProgram(deps: LifecycleDeps, id: string): Promise<LifecycleResult> {
  if (!(await allowed(deps))) return { ok: false, forbidden: true };
  let callerId: string | null;
  try {
    callerId = await deps.getUserId();
  } catch {
    callerId = null;
  }
  if (!callerId) return { ok: false, forbidden: true };
  if (!(await deps.db.exists(id))) return { ok: false, notFound: true };
  if ((await deps.db.activateRetired(id, callerId)) === 1) return { ok: true, id };
  const row = await deps.db.findStatus(id);
  if (!row) return { ok: false, notFound: true };
  return row.status === "retired" && row.submittedBy === callerId ? { ok: false, ownSubmission: true } : { ok: false, notRetired: true };
}

// `now` is passed in so tests control the clock; stored as UTC.
export const confirmProgram = (deps: LifecycleDeps, id: string, now: Date) =>
  run(deps, id, (db) => db.setConfirmedAt(id, now));
