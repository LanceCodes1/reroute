import { startOfPacificDay } from "@/lib/startOfPacificDay";

// Fixed here, never read from config (Lance approved, Dec 10).
export const COPILOT_DAILY_CAP = 30; // per person, per Pacific day
export const COPILOT_PER_MINUTE = 8; // per person
export const COPILOT_GLOBAL_DAILY_CAP = 1500; // the whole site, per instance, per Pacific day (best effort; the model account's own spend limit is the hard stop)

export type LimitResult = "ok" | "minute" | "global";

// In-memory, per server instance. A refused request is never counted.
export function createLimiter({ perMinute, globalPerDay }: { perMinute: number; globalPerDay: number }) {
  const recent = new Map<string, number[]>();
  let day = "";
  let total = 0;
  return {
    check(userId: string, now: Date): LimitResult {
      const today = startOfPacificDay(now).toISOString();
      if (today !== day) {
        day = today;
        total = 0;
      }
      if (total >= globalPerDay) return "global";
      const t = now.getTime();
      const times = (recent.get(userId) ?? []).filter((x) => t - x < 60_000);
      if (times.length >= perMinute) {
        recent.set(userId, times);
        return "minute";
      }
      times.push(t);
      recent.set(userId, times);
      total += 1;
      return "ok";
    },
  };
}

export type DailyCount = { day: string; count: number };

// Per-person daily count, kept in Clerk private metadata under its own key (no database change). Another day, or anything
// garbled, starts at 0.
export function copilotDailyCheck(privateMetadata: unknown, now: Date): { allowed: boolean; next: DailyCount } {
  const day = startOfPacificDay(now).toISOString();
  const saved = (privateMetadata as Record<string, { day?: unknown; count?: unknown } | undefined> | null)?.copilot;
  const count = saved?.day === day && Number.isInteger(saved.count) && (saved.count as number) >= 0 ? (saved.count as number) : 0;
  return { allowed: count < COPILOT_DAILY_CAP, next: { day, count: count + 1 } };
}
