import { startOfPacificDay } from "@/lib/startOfPacificDay";

// Flyers read per navigator per Pacific day. Fixed here, never read from config (Lance, Dec 9: room for rehearsals).
export const FLYER_DAILY_CAP = 20;

export type FlyerCount = { day: string; count: number };

// The count lives in the navigator's Clerk private metadata (server-only): { flyerDrop: { day, count } }.
// Another day, or anything garbled, starts at 0.
export function flyerCapCheck(privateMetadata: unknown, now: Date): { allowed: boolean; next: FlyerCount } {
  const day = startOfPacificDay(now).toISOString();
  const saved = (privateMetadata as { flyerDrop?: { day?: unknown; count?: unknown } } | null)?.flyerDrop;
  const count = saved?.day === day && Number.isInteger(saved.count) && (saved.count as number) >= 0 ? (saved.count as number) : 0;
  return { allowed: count < FLYER_DAILY_CAP, next: { day, count: count + 1 } };
}

// Off switch: FLYER_DROP_DISABLED=1 hides the button and closes the route. On by default.
export function flyerDropEnabled(disabled: string | undefined): boolean {
  return disabled?.trim() !== "1";
}

// Flyer Drop v2 (participants): its own off switch. FLYER_DROP_PARTICIPANTS_DISABLED=1 hides the participant page and
// entry points and closes the participant route; FLYER_DROP_DISABLED=1 (the whole feature) turns it off too.
export function flyerParticipantsEnabled(env: { FLYER_DROP_DISABLED?: string; FLYER_DROP_PARTICIPANTS_DISABLED?: string }): boolean {
  return flyerDropEnabled(env.FLYER_DROP_DISABLED) && flyerDropEnabled(env.FLYER_DROP_PARTICIPANTS_DISABLED);
}
