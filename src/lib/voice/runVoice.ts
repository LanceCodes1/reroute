import type { DailyCount, createLimiter } from "@/lib/copilot/limits";
import type { TtsClient } from "./elevenLabsClient";
import { voiceDailyCheck } from "./limits";
import { speakableText } from "./speakable";
import { voiceIdFor } from "./voices";

export const VOICE_TIMEOUT_MS = 5_000;

export type VoiceDeps = {
  disabled: boolean;
  getUserId: () => Promise<string | null>;
  getPrivateMetadata: (userId: string) => Promise<unknown>;
  saveCount: (userId: string, next: DailyCount) => Promise<void>;
  limiter: ReturnType<typeof createLimiter>;
  client: TtsClient | null;
  now: () => Date;
  verifyToken: (token: unknown, text: string, now: Date) => boolean; // only Ari's own, signed words
};

export type VoiceResponse =
  | { kind: "audio"; audio: ArrayBuffer }
  | { kind: "off" | "signed_out" | "bad_request" | "no_key" | "unavailable" | "failed" }
  | { kind: "limit"; reason: "minute" | "daily" | "global" };

// The whole server side of Ari's voice, with ElevenLabs injected so tests use a stand-in. Only text that is speakable
// exactly as sent is ever voiced (so the 200-character cut and the no-digits rule hold even if the browser is bypassed).
export async function runVoice(deps: VoiceDeps, body: unknown): Promise<{ status: number; body: VoiceResponse }> {
  if (deps.disabled) return { status: 404, body: { kind: "off" } };

  let userId: string | null = null;
  try {
    userId = await deps.getUserId();
  } catch {
    userId = null;
  }
  if (!userId) return { status: 401, body: { kind: "signed_out" } };

  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const voiceId = voiceIdFor(b.voice);
  const raw = typeof b.text === "string" ? b.text.replace(/\s+/g, " ").trim() : null;
  const text = raw === null ? null : speakableText(raw);
  if (!voiceId || !text || text !== raw) return { status: 400, body: { kind: "bad_request" } };
  if (!deps.verifyToken(b.token, text, deps.now())) return { status: 400, body: { kind: "bad_request" } };

  if (!deps.client) return { status: 503, body: { kind: "no_key" } };

  const now = deps.now();
  const burst = deps.limiter.check(userId, now);
  if (burst !== "ok") return { status: 429, body: { kind: "limit", reason: burst } };

  let daily: ReturnType<typeof voiceDailyCheck>;
  try {
    daily = voiceDailyCheck(await deps.getPrivateMetadata(userId), now);
  } catch {
    return { status: 503, body: { kind: "unavailable" } }; // fail closed: no call
  }
  if (!daily.allowed) return { status: 429, body: { kind: "limit", reason: "daily" } };
  try {
    await deps.saveCount(userId, daily.next); // saved before the call, so parallel requests can't all read the old count
  } catch {
    return { status: 503, body: { kind: "unavailable" } }; // fail closed: no call
  }

  const ctl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      ctl.abort();
      reject(new Error("timeout"));
    }, VOICE_TIMEOUT_MS);
  });
  try {
    const audio = await Promise.race([deps.client.speak({ text, voiceId, signal: ctl.signal }), timeout]);
    return { status: 200, body: { kind: "audio", audio } };
  } catch {
    return { status: 502, body: { kind: "failed" } };
  } finally {
    clearTimeout(timer);
  }
}
