// In-memory rate limits for the remote MCP endpoint (no database, no schema change). Fixed one-minute windows: a limit per
// caller and a total. Each Vercel instance keeps its own counts, so the real ceiling is per instance (documented).
export const PER_CALLER_PER_MINUTE = 120;
export const TOTAL_PER_MINUTE = 600;
const WINDOW_MS = 60_000;

export type Take = { ok: true } | { ok: false; retryAfterSeconds: number };

export interface RateLimiter {
  take(callerKey: string, nowMs: number): Take;
  size(): number; // callers held in memory (for tests)
}

export function createRateLimiter({ perCaller, total }: { perCaller: number; total: number }): RateLimiter {
  let window = -1;
  let used = 0;
  let callers = new Map<string, number>();

  return {
    take(callerKey, nowMs) {
      const current = Math.floor(nowMs / WINDOW_MS);
      if (current !== window) {
        // A new minute: drop every old count, so memory never outlives one window.
        window = current;
        used = 0;
        callers = new Map();
      }
      const retryAfterSeconds = Math.max(1, Math.ceil(((current + 1) * WINDOW_MS - nowMs) / 1000));
      const mine = callers.get(callerKey) ?? 0;
      if (mine >= perCaller || used >= total) return { ok: false, retryAfterSeconds };
      callers.set(callerKey, mine + 1);
      used++;
      return { ok: true };
    },
    size: () => callers.size,
  };
}
