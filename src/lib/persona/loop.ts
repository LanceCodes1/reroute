import { parseAction } from "@/lib/persona/action";
import { checkAction } from "@/lib/persona/guard";
import { outcomeSeen } from "@/lib/persona/finished";
import type { Ended, PageView, Persona, Step } from "@/lib/persona/types";

// The browser side (Playwright in the spec, a fake in unit tests).
export type Driver = {
  view(): Promise<PageView>;
  click(id: number): Promise<void>;
  type(id: number, text: string): Promise<void>;
  scroll(): Promise<void>;
  back(): Promise<void>;
};

// The model side: returns the raw answer for one step (Claude in the spec, a script in unit tests).
export type Brain = {
  next(input: { persona: Persona; history: Step[]; view: PageView; step: number; maxSteps: number }): Promise<unknown>;
};

export type PersonaRun = { steps: Step[]; ended: Ended; outcomeSeen: boolean; last: PageView | null; views: PageView[] };

const pathOf = (url: string) => {
  try {
    const u = new URL(url);
    return u.pathname + u.search;
  } catch {
    return url;
  }
};

// One persona, one goal, no map: look, pick one action, check it against the guard, do it. Stops at done, give_up,
// the step cap or the time budget. A refused or broken step is recorded and counts toward the cap.
export async function runPersona(opts: {
  persona: Persona;
  driver: Driver;
  brain: Brain;
  maxSteps: number;
  timeBudgetMs?: number;
  now?: () => number;
}): Promise<PersonaRun> {
  const { persona, driver, brain, maxSteps } = opts;
  const now = opts.now ?? Date.now;
  const started = now();
  const steps: Step[] = [];
  const views: PageView[] = [];
  let seen = false;
  let last: PageView | null = null;

  for (let n = 1; n <= maxSteps; n++) {
    if (opts.timeBudgetMs !== undefined && now() - started >= opts.timeBudgetMs) return { steps, ended: "time", outcomeSeen: seen, last, views };
    const view = await driver.view();
    last = view;
    views.push(view);
    seen ||= outcomeSeen(view.text);
    const path = pathOf(view.url);

    let raw: unknown;
    try {
      raw = await brain.next({ persona, history: steps, view, step: n, maxSteps });
    } catch (e) {
      steps.push({ n, action: "invalid", path, thought: "", confusing: [], outcome: "error", note: `model: ${(e as Error).message}` });
      continue;
    }
    const parsed = parseAction(raw, view);
    if (!parsed.ok) {
      steps.push({ n, action: "invalid", path, thought: "", confusing: [], outcome: "invalid", note: parsed.reason });
      continue;
    }
    const a = parsed.action;
    const target = a.target !== undefined ? view.elements.find((e) => e.id === a.target)?.name : undefined;
    const step: Step = { n, action: a.action, target, path, thought: a.thought, confusing: a.confusing_words, outcome: "ok" };
    steps.push(step);

    const guard = checkAction(a, view);
    if (!guard.ok) {
      step.outcome = "blocked";
      step.note = guard.reason;
      continue;
    }
    if (a.action === "done" || a.action === "give_up") {
      const after = await driver.view();
      last = after;
      seen ||= outcomeSeen(after.text);
      return { steps, ended: a.action, outcomeSeen: seen, last, views };
    }
    try {
      if (a.action === "click") await driver.click(a.target!);
      else if (a.action === "type") await driver.type(a.target!, a.text!);
      else if (a.action === "scroll") await driver.scroll();
      else await driver.back();
    } catch (e) {
      step.outcome = "error";
      step.note = (e as Error).message.split("\n")[0].slice(0, 160);
    }
  }
  last = await driver.view();
  seen ||= outcomeSeen(last.text);
  return { steps, ended: "cap", outcomeSeen: seen, last, views };
}
