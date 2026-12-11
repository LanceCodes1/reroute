// Ari Copilot's words are checked by code. Numbers only ever come from the screen Ari opens, never from Ari's own sentence.
export const MAX_REPLY_CHARS = 240;
const SPELLED_NUMBER = /\b(?:zero|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred|thousand|dozen|percent|dollars?|cents?|bucks)\b/i;
const RANKING = /\b(?:best|better|worse|worst|rank(?:s|ed|ing)?|recommend(?:s|ed|ation)?|winner|top pick|ideal|perfect|number one|should (?:take|pick|choose|go|join|do|start)|go with|right (?:one|choice|fit|program)|fits you|suits you|works for you)\b|#\s?\d/i;
const LINK = /https?:|www\.|:\/\/|\.(?:com|org|net|io)\b/i;

export type ReplyCheck = { ok: true } | { ok: false; why: string };

// 1-2 short sentences; no digits, $, %, spelled-out numbers, links or ranking words.
export function checkReply(text: unknown): ReplyCheck {
  if (typeof text !== "string" || text.trim() === "") return { ok: false, why: "empty" };
  if (text.length > MAX_REPLY_CHARS) return { ok: false, why: "too long" };
  if (/[0-9$%]/.test(text)) return { ok: false, why: "number" };
  if (SPELLED_NUMBER.test(text)) return { ok: false, why: "spelled number" };
  if (RANKING.test(text)) return { ok: false, why: "ranking" };
  if (LINK.test(text)) return { ok: false, why: "link" };
  const sentences = text.split(/[.!?]+(?:\s+|$)/).filter((s) => s.trim() !== "");
  if (sentences.length > 2) return { ok: false, why: "too many sentences" };
  return { ok: true };
}
