import { createHmac, timingSafeEqual } from "node:crypto";
import { speakableText } from "./speakable";

// Only Ari's own replies are ever voiced (reviewer HIGH, Dec 13). /api/copilot signs the words it produced; /api/ari-voice
// checks the signature. The signing key is derived from the server's Clerk secret with its own label, so there is no new
// key to manage and the secret itself never signs anything directly. Server only.
export const VOICE_TOKEN_TTL_MS = 10 * 60_000;

export type VoiceToken = { text: string; exp: number; sig: string };

export function voiceSigningKey(secret: string | undefined = process.env.CLERK_SECRET_KEY): Buffer | null {
  return secret ? createHmac("sha256", secret).update("reroute/ari-voice/v1").digest() : null;
}

const mac = (key: Buffer, text: string, exp: number) => createHmac("sha256", key).update(`${exp}\n${text}`).digest("hex");

// Signs the words that will actually be spoken (cut to 200 and tidied), or nothing if Ari may not say them.
export function signVoice(reply: string, now: Date, key: Buffer | null): VoiceToken | null {
  const text = speakableText(reply);
  if (!key || !text) return null;
  const exp = now.getTime() + VOICE_TOKEN_TTL_MS;
  return { text, exp, sig: mac(key, text, exp) };
}

export function verifyVoice(token: unknown, text: string, now: Date, key: Buffer | null): boolean {
  if (!key || typeof token !== "object" || token === null) return false;
  const t = token as Record<string, unknown>;
  if (t.text !== text || typeof t.exp !== "number" || typeof t.sig !== "string" || t.exp < now.getTime()) return false;
  const want = Buffer.from(mac(key, text, t.exp), "hex");
  const got = Buffer.from(t.sig, "hex");
  return got.length === want.length && timingSafeEqual(got, want);
}
