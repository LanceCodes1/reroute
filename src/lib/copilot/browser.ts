import { safeReturnPath } from "@/lib/signInReturn";
import type { CopilotAct } from "./resolveToolCall";
import type { CopilotPageKey } from "./pages";

const ALLOWED = /^\/(?:programs(?:\/[A-Za-z0-9_-]+)?|compare|stack|routes|flyer-drop|ari)(?:\?|$)/;

// The browser follows only same-site paths on Ari Copilot's own list, even if a response were tampered with.
export function allowedHref(href: unknown): boolean {
  if (typeof href !== "string" || !ALLOWED.test(href)) return false;
  return safeReturnPath(href) === href;
}

export type Undo = { fromHref: string; prevPicks: string[]; changedPicks: boolean; navigated: boolean };
type RunDeps = { from: string; currentPicks: string[]; setPicks: (ids: string[]) => void; push: (href: string) => void };

// Runs one action: set this tab's picks and/or open a page. Returns what Back needs, or null if nothing was allowed to run.
export function runAct(act: CopilotAct, deps: RunDeps): Undo | null {
  const goes = act.href !== null && allowedHref(act.href);
  if (act.href !== null && !goes) return null;
  const sets = act.picks !== null;
  if (!goes && !sets) return null;
  if (sets) deps.setPicks(act.picks!);
  if (goes) deps.push(act.href!);
  return { fromHref: deps.from, prevPicks: deps.currentPicks, changedPicks: sets, navigated: goes };
}

export function backAct(undo: Undo, deps: Pick<RunDeps, "setPicks" | "push">): void {
  if (undo.changedPicks) deps.setPicks(undo.prevPicks);
  if (undo.navigated && allowedHref(undo.fromHref.split("#")[0])) deps.push(undo.fromHref);
}

// Taps that say something real on each page, so nobody has to type.
const CHIPS: Record<CopilotPageKey, string[]> = {
  browse: ["What am I looking at?", "Compare the programs I picked", "How do I compare programs?"],
  program: ["What is on this page?", "Compare this with another program"],
  compare: ["What do these boxes mean?", "What does the chart show?", "Take me to Build my stack"],
  stack: ["How does stacking work?", "What does the dashed line mean?"],
  routes: ["What are these routes?", "Which road is for quick cash?", "Take me to Build my stack"],
  flyer: ["How does this work?", "Who sees my flyer?"],
};
export const starterChips = (key: CopilotPageKey): string[] => CHIPS[key];
