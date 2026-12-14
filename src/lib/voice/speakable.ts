import { checkReply } from "@/lib/copilot/replyCheck";

// What Ari may say out loud (Lance, Dec 13): at most 200 characters, cut at the last full sentence that fits, and the same
// word rules as the Copilot's reply (so never a digit, $, %, spelled-out number or link). Otherwise nothing is spoken.
export const SPOKEN_REPLY_MAX = 200;

export function speakableText(text: unknown): string | null {
  if (typeof text !== "string") return null;
  let spoken = text.replace(/\s+/g, " ").trim();
  if (spoken.length > SPOKEN_REPLY_MAX) {
    const head = spoken.slice(0, SPOKEN_REPLY_MAX + 1); // +1: a sentence may end exactly at 200 and be followed by a space
    const ends = [...head.matchAll(/[.!?](?=\s|$)/g)].map((m) => m.index! + 1).filter((i) => i <= SPOKEN_REPLY_MAX);
    if (ends.length === 0) return null;
    spoken = spoken.slice(0, ends[ends.length - 1]).trim();
  }
  return checkReply(spoken).ok ? spoken : null;
}
