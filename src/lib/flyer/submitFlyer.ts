import { startOfPacificDay } from "@/lib/startOfPacificDay";
import { validateProgramInput, type ProgramData, type ProgramErrors, type RawProgramInput } from "@/lib/validateProgramInput";

// Flyer Drop v2 (participants): sends per person per Pacific day, counted from the database (pending programs with
// their id), so typed-in sends that skip the photo step count too.
export const FLYER_SEND_DAILY_CAP = 3;

// Lance approved these words (plan, Dec 9). "cap" mirrors v1's cap line and is flagged in the log for his OK.
export const SEND_MESSAGES = {
  off: "Flyer Drop is off right now.",
  signedOut: "Sign in to send a flyer.",
  waiting: "You already have a flyer waiting for a navigator. You can send another once it's checked.",
  cap: `You've sent ${FLYER_SEND_DAILY_CAP} flyers today. You can send more tomorrow.`,
  sent: "Sent. A navigator will check it before it shows up.",
} as const;

// What the server saves. Everything after the form's fields is set here, never taken from the form.
export type PendingProgramData = ProgramData & {
  status: "pending";
  submittedBy: string;
  verificationStatus: "UNVERIFIED";
  lastConfirmedAt: null;
};

export type SubmitDeps = {
  disabled: boolean;
  getUserId(): Promise<string | null>;
  db: {
    countSentSince(userId: string, since: Date): Promise<number>;
    countWaiting(userId: string): Promise<number>;
    createPending(data: PendingProgramData): Promise<{ id: string }>; // create only: a send never updates or deletes
  };
  now(): Date;
};

export type SubmitResult =
  | { ok: true; id: string; remaining: number }
  | { ok: false; reason: "off" | "signed_out" | "waiting" | "cap"; message: string }
  | { ok: false; reason: "invalid"; errors: ProgramErrors };

// Order: off switch, sign-in, the form's own validation, one waiting per person, the daily cap, then one create.
// Two sends at the very same moment could both pass the checks; the action runs one send at a time per person.
export async function submitFlyerDraft(deps: SubmitDeps, raw: RawProgramInput): Promise<SubmitResult> {
  if (deps.disabled) return { ok: false, reason: "off", message: SEND_MESSAGES.off };
  let userId: string | null;
  try {
    userId = await deps.getUserId();
  } catch {
    userId = null;
  }
  if (!userId) return { ok: false, reason: "signed_out", message: SEND_MESSAGES.signedOut };

  const v = validateProgramInput(raw);
  if (!v.ok) return { ok: false, reason: "invalid", errors: v.errors };

  if ((await deps.db.countWaiting(userId)) > 0) return { ok: false, reason: "waiting", message: SEND_MESSAGES.waiting };
  const sent = await deps.db.countSentSince(userId, startOfPacificDay(deps.now()));
  if (sent >= FLYER_SEND_DAILY_CAP) return { ok: false, reason: "cap", message: SEND_MESSAGES.cap };

  // The navigator decides conditions and verification; the participant never does.
  const { id } = await deps.db.createPending({
    ...v.data,
    conditionsStatus: "unknown",
    status: "pending",
    submittedBy: userId,
    verificationStatus: "UNVERIFIED",
    lastConfirmedAt: null,
  });
  return { ok: true, id, remaining: Math.max(0, FLYER_SEND_DAILY_CAP - sent - 1) };
}
