import { speakableText } from "./speakable";
import type { VoiceChoice, VoiceKey } from "./voices";

// The browser's side, as pure rules. Captions are always shown; this only decides the sound.
export type SpeechPlan = { kind: "none" } | { kind: "speak"; voice: VoiceKey; text: string };

export function planSpeech({ choice, muted, enabled, reply }: { choice: VoiceChoice; muted: boolean; enabled: boolean; reply: string | null }): SpeechPlan {
  if (!enabled || muted || choice === "off") return { kind: "none" };
  const text = speakableText(reply);
  return text ? { kind: "speak", voice: choice, text } : { kind: "none" };
}

export type ServerOutcome = "audio" | "no_key" | "failed" | "limit" | "unavailable" | "network" | "signed_out" | "off" | "bad_request";

// No key, a failed call, today's cap or no network → the browser's own voice says the same words. Off or a refused text → silence.
export function afterServer(outcome: ServerOutcome): "play" | "browser" | "none" {
  if (outcome === "audio") return "play";
  if (outcome === "off" || outcome === "bad_request") return "none";
  return "browser";
}
