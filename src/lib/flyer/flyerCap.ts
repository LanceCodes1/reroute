import { startOfPacificDay } from "@/lib/startOfPacificDay";

// Flyers read per navigator per Pacific day. Fixed here, never read from config (Lance, Dec 9: room for rehearsals).
export const FLYER_DAILY_CAP = 20;

export type FlyerCount = { day: string; count: number };

// Who may read flyers, how many a Pacific day, and where the count lives in Clerk private metadata (server-only).
export type FlyerPolicy = { cap: number; key: "flyerDrop" | "flyerDropParticipant"; navigatorOnly: boolean };
export const NAVIGATOR_POLICY: FlyerPolicy = { cap: FLYER_DAILY_CAP, key: "flyerDrop", navigatorOnly: true };
// Flyer Drop v2 (Lance): any signed-in person, 3 a day, counted apart from a navigator's 20.
export const PARTICIPANT_POLICY: FlyerPolicy = { cap: 3, key: "flyerDropParticipant", navigatorOnly: false };

// Lance, Dec 13: accounts on the server's FLYER_RAISED_LIMIT_USER_IDS list (comma-separated Clerk user ids) read up to
// 50 a day, on either route. Fixed here; only the list comes from config.
export const FLYER_RAISED_DAILY_CAP = 50;

// Permission check for the raised limit: the Clerk user id (from auth() on the server) must exactly match an id on the
// list. Keeps the route's own count key and rules. Missing, empty or garbled config raises nobody.
export function flyerPolicyFor(
  base: FlyerPolicy,
  { userId, raisedIds }: { userId: string | null | undefined; raisedIds: string | undefined },
): FlyerPolicy {
  if (typeof userId !== "string" || userId.trim() === "") return base;
  const listed = (raisedIds ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => id !== "");
  return listed.includes(userId) ? { ...base, cap: FLYER_RAISED_DAILY_CAP } : base;
}

// The count: { [policy.key]: { day, count } }. Another day, or anything garbled, starts at 0.
export function flyerCapCheck(privateMetadata: unknown, now: Date, policy: FlyerPolicy = NAVIGATOR_POLICY): { allowed: boolean; next: FlyerCount } {
  const day = startOfPacificDay(now).toISOString();
  const saved = (privateMetadata as Record<string, { day?: unknown; count?: unknown } | undefined> | null)?.[policy.key];
  const count = saved?.day === day && Number.isInteger(saved.count) && (saved.count as number) >= 0 ? (saved.count as number) : 0;
  return { allowed: count < policy.cap, next: { day, count: count + 1 } };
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
