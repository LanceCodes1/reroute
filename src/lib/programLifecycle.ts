import { allowed } from "@/lib/programActions";

export type LifecycleDeps = {
  // Returns Clerk publicMetadata for the current caller, or null when signed out.
  getMetadata: () => Promise<unknown>;
  // No delete here on purpose: programs are only ever retired, never removed.
  db: {
    exists: (id: string) => Promise<boolean>;
    setStatus: (id: string, status: "active" | "retired") => Promise<unknown>;
    setConfirmedAt: (id: string, at: Date) => Promise<unknown>;
  };
};

export type LifecycleResult =
  | { ok: true; id: string }
  | { ok: false; forbidden: true }
  | { ok: false; notFound: true };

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

export const retireProgram = (deps: LifecycleDeps, id: string) =>
  run(deps, id, (db) => db.setStatus(id, "retired"));

export const unretireProgram = (deps: LifecycleDeps, id: string) =>
  run(deps, id, (db) => db.setStatus(id, "active"));

// `now` is passed in so tests control the clock; stored as UTC.
export const confirmProgram = (deps: LifecycleDeps, id: string, now: Date) =>
  run(deps, id, (db) => db.setConfirmedAt(id, now));
