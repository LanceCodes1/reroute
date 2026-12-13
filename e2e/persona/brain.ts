import Anthropic from "@anthropic-ai/sdk";
import type { Brain } from "../../src/lib/persona/loop";
import type { PageView, Persona, Step } from "../../src/lib/persona/types";

// Claude plays the persona (opt-in run only). The key is read from the environment by the SDK, only checked, never printed.
export const PERSONA_MODEL = process.env.PERSONA_MODEL?.trim() || "claude-sonnet-5-5";

const ACT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["action", "target", "text", "thought", "confusing_words"],
  properties: {
    action: { type: "string", enum: ["click", "type", "scroll", "back", "done", "give_up"] },
    target: { type: "integer", description: "The element number for click or type; -1 otherwise." },
    text: { type: "string", description: "What to type, for type only; empty otherwise." },
    thought: { type: "string", description: "One short sentence, in the persona's voice: why this action." },
    confusing_words: { type: "array", items: { type: "string" }, description: "Words or labels on this page the persona wouldn't understand. Often empty." },
  },
} as const;

const SCORE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["score", "why"],
  properties: { score: { type: "integer" }, why: { type: "string" } },
} as const;

const GRADE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["paidPrograms", "comingHome", "whereTheyLed"],
  properties: { paidPrograms: { type: "boolean" }, comingHome: { type: "boolean" }, whereTheyLed: { type: "boolean" } },
} as const;

// The one line from docs/scope.md the judge's summary is graded against.
const CORE = "Reroute puts two or three paid (learn-and-earn) programs side by side for people coming home from prison, and shows where each one actually led for people who went before.";

const MAX_TEXT = 2500;
const MAX_ELEMENTS = 90;

function system(p: Persona): string {
  return [
    `You are role-playing a real person using a website for the first time. Persona: ${p.persona}`,
    `Your goal: ${p.goal}`,
    "You have no map of the site and can't type web addresses. You see one page at a time: its text and a numbered list of things you can press or type into.",
    "Each turn pick exactly ONE action: click an element, type into a text field, scroll, go back, done (you believe you reached the goal), or give_up (you're stuck).",
    "Act like the persona would: if a label would confuse them, say so in confusing_words. Don't pretend to know things the page doesn't show.",
    "This is a read-only test: buttons that send, save, approve, delete or ask an AI are blocked. If one is refused, choose something else.",
  ].join("\n");
}

function stepPrompt(input: { history: Step[]; view: PageView; step: number; maxSteps: number }): string {
  const { view } = input;
  const path = (() => {
    try {
      return new URL(view.url).pathname;
    } catch {
      return view.url;
    }
  })();
  const history = input.history.slice(-10).map((s) => `${s.n}. ${s.action}${s.target ? ` "${s.target}"` : ""} on ${s.path.split("?")[0]} → ${s.outcome}${s.note ? ` (${s.note})` : ""}`);
  const elements = view.elements
    .slice(0, MAX_ELEMENTS)
    .map((e) => `[${e.id}] ${e.role} "${e.name}"${e.disabled ? " (disabled)" : ""}${e.external ? " (leaves the site)" : ""}`);
  return [
    `Step ${input.step} of ${input.maxSteps}.`,
    history.length ? `What you did so far:\n${history.join("\n")}` : "You just arrived.",
    `\nPage: "${view.title}" (${path})`,
    `Page text:\n${view.text.slice(0, MAX_TEXT)}`,
    `\nYou can press or type into:\n${elements.join("\n")}`,
  ].join("\n");
}

async function json<T>(anthropic: Anthropic, system: string, user: string, schema: object, maxTokens = 600): Promise<T> {
  const response = await anthropic.messages.create({
    model: PERSONA_MODEL,
    max_tokens: maxTokens,
    system,
    messages: [{ role: "user", content: user }],
    output_config: { effort: "low", format: { type: "json_schema", schema: schema as Record<string, unknown> } },
  });
  const text = response.content.find((b) => b.type === "text");
  if (!text || text.type !== "text") throw new Error(`no text (${response.stop_reason})`);
  return JSON.parse(text.text) as T;
}

export function createPersonaClaude() {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set (the persona run needs Claude)");
  const anthropic = new Anthropic({ maxRetries: 2 });

  const brain: Brain = {
    next: ({ persona, history, view, step, maxSteps }) => json(anthropic, system(persona), stepPrompt({ history, view, step, maxSteps }), ACT_SCHEMA),
  };

  const compact = (steps: Step[]) =>
    steps.map((s) => `${s.n}. ${s.action}${s.target ? ` "${s.target}"` : ""} on ${s.path.split("?")[0]} → ${s.outcome}: ${s.thought}`).join("\n");

  return {
    brain,
    // The judge, after its 3 minutes: one sentence from what it saw (its own steps and the pages' text).
    async summary(persona: Persona, steps: Step[], views: PageView[]): Promise<string> {
      const seen = [...new Map(views.map((v) => [v.url.split("?")[0], v])).values()]
        .slice(0, 8)
        .map((v) => `"${v.title}": ${v.text.slice(0, 600)}`)
        .join("\n\n");
      const r = await json<{ sentence: string }>(
        anthropic,
        system(persona),
        `Time's up. From only what you saw:\n${compact(steps)}\n\nPages you saw:\n${seen}\n\nIn one sentence, what does Reroute do?`,
        { type: "object", additionalProperties: false, required: ["sentence"], properties: { sentence: { type: "string" } } },
      );
      return r.sentence;
    },
    async grade(sentence: string) {
      return json<{ paidPrograms: boolean; comingHome: boolean; whereTheyLed: boolean }>(
        anthropic,
        "You grade a one-sentence summary of a website against its core purpose. Be strict but fair: paraphrase is fine.",
        `Core purpose: ${CORE}\n\nSummary: "${sentence}"\n\nDoes the summary mention: paid programs (paid training, learn-and-earn, stipends)? people coming home from prison (reentry)? seeing where programs led (outcomes, who got jobs)?`,
        GRADE_SCHEMA,
      );
    },
    // 1–5 with the fixed rubric; the code clamps it to the finished band afterwards.
    async score(persona: Persona, steps: Step[], finished: boolean, ended: string) {
      return json<{ score: number; why: string }>(
        anthropic,
        "You score a usability walkthrough. Rubric: 5 finished with no backtracking; 4 finished with 1–2 detours; 3 finished with a struggle; 2 got partway; 1 stuck early. One short sentence for why. Never include emails or ids.",
        `Persona: ${persona.persona}\nGoal: ${persona.goal}\nFinished (checked by code): ${finished ? "yes" : "no"}; ended: ${ended}\nSteps:\n${compact(steps)}`,
        SCORE_SCHEMA,
      );
    },
  };
}
