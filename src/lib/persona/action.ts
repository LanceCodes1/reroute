import { ACTIONS, type ActionKind, type AgentAction, type PageView } from "@/lib/persona/types";

export type ParsedAction = { ok: true; action: AgentAction } | { ok: false; reason: string };

const clip = (s: string, n: number) => s.trim().slice(0, n);

// The model's answer, checked before anything happens: a known action, a target that is on this page, text when typing.
export function parseAction(raw: unknown, view: PageView): ParsedAction {
  if (!raw || typeof raw !== "object") return { ok: false, reason: "not an object" };
  const r = raw as Record<string, unknown>;
  if (!ACTIONS.includes(r.action as ActionKind)) return { ok: false, reason: `unknown action ${String(r.action)}` };
  const kind = r.action as ActionKind;
  const action: AgentAction = {
    action: kind,
    thought: typeof r.thought === "string" ? clip(r.thought, 300) : "",
    confusing_words: Array.isArray(r.confusing_words)
      ? r.confusing_words.filter((w): w is string => typeof w === "string").map((w) => clip(w, 40)).filter(Boolean).slice(0, 5)
      : [],
  };
  if (kind === "click" || kind === "type") {
    if (typeof r.target !== "number" || !view.elements.some((e) => e.id === r.target)) return { ok: false, reason: "target not on this page" };
    action.target = r.target;
  }
  if (kind === "type") {
    if (typeof r.text !== "string" || !r.text.trim()) return { ok: false, reason: "type needs text" };
    action.text = clip(r.text, 100);
  }
  return { ok: true, action };
}
