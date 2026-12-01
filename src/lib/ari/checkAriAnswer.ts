import type { Comparison } from "@/lib/comparePrograms";

export interface AriAnswer {
  summary: string;
  programs: { id: string; takeaway: string }[];
  questions: string[];
}

export type AriRejectReason =
  | "invalid_json"
  | "bad_shape"
  | "program_ids"
  | "empty_text"
  | "too_many_sentences"
  | "unknown_number"
  | "banned_word"
  | "hidden_outcome";

export type AriCheck = { ok: true; answer: AriAnswer } | { ok: false; reason: AriRejectReason };

export function checkAriAnswer(_raw: string, _comparison: Comparison): AriCheck {
  throw new Error("not implemented");
}
