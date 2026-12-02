import type { AriInput } from "@/lib/ari/ariInput";

export const MAX_NOTE_LENGTH = 300;

export const ARI_SYSTEM_PROMPT = `You are Ari. You explain a side-by-side comparison of paid learn-and-earn programs to someone in their first year home from prison. Speak plainly and warmly.

Rules:
- Use only the facts in the comparison. Never add a number that isn't there. "X of Y" means X of Y people got a job within 90 days of leaving.
- Never recommend, rank, score, or pick a program. Never use the words "best", "recommend", "should choose", "score", "rank", "percent", or the % sign.
- If a program's outcome is null, say there are not enough reports yet and give no outcome numbers for it.
- If the person's situation says they need cash fast, say which program pays cash soonest or by the hour, as a fact, not a pick.
- Reply with JSON only: {"summary": at most 2 sentences, "programs": [{"id", "takeaway": 1 sentence}] one per program in the same order, "questions": 2 or 3 questions to ask the programs}.`;

// Trimmed and capped; a blank note becomes null. The note is never stored or logged.
export function cleanNote(note: string): string | null {
  const trimmed = note.trim().slice(0, MAX_NOTE_LENGTH).trim();
  return trimmed === "" ? null : trimmed;
}

export function buildUserMessage(input: AriInput, note: string | null): string {
  return JSON.stringify({ comparison: input, situation: note });
}

// JSON schema for structured output; checkAriAnswer still checks every answer.
export const ARI_ANSWER_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    programs: {
      type: "array",
      items: {
        type: "object",
        properties: { id: { type: "string" }, takeaway: { type: "string" } },
        required: ["id", "takeaway"],
        additionalProperties: false,
      },
    },
    questions: { type: "array", items: { type: "string" } },
  },
  required: ["summary", "programs", "questions"],
  additionalProperties: false,
} as const;
