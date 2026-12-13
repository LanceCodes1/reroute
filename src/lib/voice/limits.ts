import { startOfPacificDay } from "@/lib/startOfPacificDay";
import type { DailyCount } from "@/lib/copilot/limits";

// Fixed here, never read from config (Lance, Dec 13).
export const VOICE_DAILY_CAP = 20; // spoken replies per person, per Pacific day
export const VOICE_PER_MINUTE = 8; // per person
export const VOICE_GLOBAL_DAILY_CAP = 600; // per instance, best effort; the ElevenLabs account's own quota is the hard stop

// Per-person count in Clerk private metadata under its own key "voice" (no database change). Another day or garbled → 0.
export function voiceDailyCheck(privateMetadata: unknown, now: Date): { allowed: boolean; next: DailyCount } {
  const day = startOfPacificDay(now).toISOString();
  const saved = (privateMetadata as Record<string, { day?: unknown; count?: unknown } | undefined> | null)?.voice;
  const count = saved?.day === day && Number.isInteger(saved.count) && (saved.count as number) >= 0 ? (saved.count as number) : 0;
  return { allowed: count < VOICE_DAILY_CAP, next: { day, count: count + 1 } };
}
