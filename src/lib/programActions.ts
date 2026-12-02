import { isNavigator } from "@/lib/isNavigator";
import {
  validateProgramInput,
  type ProgramData,
  type ProgramErrors,
  type RawProgramInput,
} from "@/lib/validateProgramInput";

export type ProgramDeps = {
  // Returns Clerk publicMetadata for the current caller, or null when signed out.
  getMetadata: () => Promise<unknown>;
  db: {
    create: (data: ProgramData) => Promise<{ id: string }>;
    update: (id: string, data: ProgramData) => Promise<unknown>;
    exists: (id: string) => Promise<boolean>;
  };
};

export type ProgramActionResult =
  | { ok: true; id: string }
  | { ok: false; forbidden: true }
  | { ok: false; notFound: true }
  | { ok: false; errors: ProgramErrors };

// Role check comes first, before any validation or database access; any auth failure means refuse.
export async function allowed(deps: Pick<ProgramDeps, "getMetadata">): Promise<boolean> {
  try {
    return isNavigator(await deps.getMetadata());
  } catch {
    return false;
  }
}

export async function createProgram(
  deps: ProgramDeps,
  raw: RawProgramInput,
): Promise<ProgramActionResult> {
  if (!(await allowed(deps))) return { ok: false, forbidden: true };
  const v = validateProgramInput(raw);
  if (!v.ok) return { ok: false, errors: v.errors };
  const { id } = await deps.db.create(v.data);
  return { ok: true, id };
}

export async function updateProgram(
  deps: ProgramDeps,
  id: string,
  raw: RawProgramInput,
): Promise<ProgramActionResult> {
  if (!(await allowed(deps))) return { ok: false, forbidden: true };
  const v = validateProgramInput(raw);
  if (!v.ok) return { ok: false, errors: v.errors };
  if (!(await deps.db.exists(id))) return { ok: false, notFound: true };
  await deps.db.update(id, v.data);
  return { ok: true, id };
}
