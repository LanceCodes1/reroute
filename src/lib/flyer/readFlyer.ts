import { isNavigator } from "@/lib/isNavigator";
import type { ProgramErrors, RawProgramInput } from "@/lib/validateProgramInput";
import { NAVIGATOR_POLICY, flyerCapCheck, type FlyerCount, type FlyerPolicy } from "@/lib/flyer/flyerCap";
import { FLYER_DRAFT_BANNER, FLYER_KIND_MESSAGES, mapFlyerAnswer } from "@/lib/flyer/flyerFields";
import { MAX_FLYER_BYTES, sniffImageType, type FlyerMediaType } from "@/lib/flyer/flyerImage";
import { FLYER_SYSTEM_PROMPT, FLYER_USER_TEXT } from "@/lib/flyer/flyerPrompt";

export const FLYER_TIMEOUT_MS = 25_000; // inside the route's 30 s maxDuration

// A failed Claude call, by Claude's error type (or "stop_<reason>") and HTTP status only: safe to log.
export class FlyerCallError extends Error {
  constructor(
    public type: string,
    public status?: number,
  ) {
    super(`flyer call failed: ${type}${status ? ` ${status}` : ""}`);
    this.name = "FlyerCallError";
  }
}

export interface FlyerClient {
  read(input: { image: Uint8Array; mediaType: FlyerMediaType; system: string; text: string; signal: AbortSignal }): Promise<string>;
}

export interface FlyerDeps {
  disabled: boolean;
  getCaller(): Promise<{ userId: string; metadata: unknown; privateMetadata: unknown } | null>;
  saveCount(userId: string, next: FlyerCount): Promise<void>;
  client: FlyerClient | null;
  now(): Date;
  timeoutMs?: number;
  // Flyer Drop v2: who may read and how many a day. Default: navigators, 20 (v1, unchanged).
  policy?: FlyerPolicy;
}

export type FlyerBody =
  | { ok: true; values: RawProgramInput; errors: ProgramErrors; banner: string }
  | { ok: false; reason: string; message: string };

// `log` is for the server's one log line only; it is never sent to the browser.
export type FlyerResult = { status: number; body: FlyerBody; log?: string };

const BY_HAND = "You can still fill in the form by hand.";
const fail = (status: number, reason: string, message: string): FlyerResult => ({ status, body: { ok: false, reason, message } });

// The photo route's core. Order: off switch, navigator check, photo checks, daily cap, then Claude. Nothing is saved
// but the daily count; the image is only passed along in memory and never stored or logged. Returns a draft only.
export async function readFlyer(deps: FlyerDeps, file: { bytes: Uint8Array } | null): Promise<FlyerResult> {
  if (deps.disabled) return fail(404, "off", "Flyer Drop is off right now.");

  const caller = await deps.getCaller();
  const policy = deps.policy ?? NAVIGATOR_POLICY;
  if (!caller) return fail(401, "signed_out", policy.navigatorOnly ? "Sign in to use Admin · Navigator tools." : "Sign in to send a flyer.");
  if (policy.navigatorOnly && !isNavigator(caller.metadata)) return fail(403, "forbidden", "You don't have Admin · Navigator access.");

  if (!file || file.bytes.length === 0) return fail(400, "no_photo", "Choose a photo of the flyer.");
  if (file.bytes.length > MAX_FLYER_BYTES) return fail(413, "too_big", "That photo is too big. Try a smaller one (under 4 MB).");
  const mediaType = sniffImageType(file.bytes);
  if (!mediaType) return fail(415, "bad_type", "Use a JPG, PNG or WebP photo.");

  const cap = flyerCapCheck(caller.privateMetadata, deps.now(), policy);
  if (!cap.allowed) {
    return fail(429, "cap", `You've read ${policy.cap} flyers today. Back tomorrow. ${BY_HAND}`);
  }
  if (!deps.client) return fail(503, "unavailable", `Flyer Drop isn't available right now. ${BY_HAND}`);

  // Count first, like Ari's reserved row: a call that fails still counts. If the count can't be saved, no call.
  try {
    await deps.saveCount(caller.userId, cap.next);
  } catch {
    return fail(503, "cap_check_failed", `Flyer Drop isn't available right now. ${BY_HAND}`);
  }

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve("timeout");
    }, deps.timeoutMs ?? FLYER_TIMEOUT_MS);
  });
  let answer: string | "timeout";
  try {
    answer = await Promise.race([
      deps.client.read({ image: file.bytes, mediaType, system: FLYER_SYSTEM_PROMPT, text: FLYER_USER_TEXT, signal: controller.signal }),
      timeout,
    ]);
  } catch (error) {
    const log = error instanceof FlyerCallError ? `type=${error.type}${error.status ? ` status=${error.status}` : ""}` : "type=unknown";
    return { ...fail(502, "error", `We couldn't read that flyer right now. ${BY_HAND}`), log };
  } finally {
    clearTimeout(timer);
  }
  if (answer === "timeout") return fail(504, "timeout", `Reading the flyer took too long. Try again. ${BY_HAND}`);

  const mapped = mapFlyerAnswer(answer);
  if (!mapped.ok && "refused" in mapped) return fail(422, mapped.refused, FLYER_KIND_MESSAGES[mapped.refused]);
  if (!mapped.ok) return fail(422, "unreadable", `We couldn't read that flyer. Try a clearer photo. ${BY_HAND}`);
  return { status: 200, body: { ok: true, values: mapped.values, errors: mapped.errors, banner: FLYER_DRAFT_BANNER } };
}
