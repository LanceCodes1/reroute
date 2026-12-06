import type { StackPick } from "@/lib/stack/combineStack";

// Saved on this device only: program ids and start months. Never money; numbers are recomputed every visit.
export const STACK_STORAGE_KEY = "reroute.stack.v1";
export type SavedStack = { a: StackPick; b: StackPick };

const VERSION = 1;

function pickOf(v: unknown, available: string[]): StackPick | null {
  if (typeof v !== "object" || v === null) return null;
  const { programId, startMonth } = v as Record<string, unknown>;
  if (typeof programId !== "string" || !available.includes(programId)) return null;
  if (typeof startMonth !== "number" || !Number.isInteger(startMonth) || startMonth < 1 || startMonth > 12) return null;
  return { programId, startMonth };
}

// Anything unexpected (bad JSON, old version, retired id, bad month, blocked storage) means nothing saved.
export function readStack(storage: Pick<Storage, "getItem"> | null, available: string[]): SavedStack | null {
  try {
    const raw = storage?.getItem(STACK_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
    const obj = parsed as Record<string, unknown>;
    if (obj.v !== VERSION) return null;
    const a = pickOf(obj.a, available);
    const b = pickOf(obj.b, available);
    return a && b ? { a, b } : null;
  } catch {
    return null;
  }
}

export function writeStack(storage: Pick<Storage, "setItem"> | null, stack: SavedStack): void {
  const pick = (p: StackPick) => ({ programId: p.programId, startMonth: p.startMonth });
  try {
    storage?.setItem(STACK_STORAGE_KEY, JSON.stringify({ v: VERSION, a: pick(stack.a), b: pick(stack.b) }));
  } catch {
    // Not remembering is fine; the stack still works for this visit.
  }
}

export function clearStack(storage: Pick<Storage, "removeItem"> | null): void {
  try {
    storage?.removeItem(STACK_STORAGE_KEY);
  } catch {
    // Nothing to clear if storage is blocked.
  }
}
