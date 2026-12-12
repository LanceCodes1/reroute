import { parseCompareIds } from "@/lib/parseCompareIds";
import type { PageView } from "@/lib/persona/types";

// "Finished" is decided by code from what was on screen, never by the model's own claim.

const OUTCOME = /got a job within 90 days of leaving|Not enough reports yet/i;

export function outcomeSeen(text: string): boolean {
  return OUTCOME.test(text);
}

// P1: a real comparison of 2+ programs is on screen (not the "pick 2 or 3" empty state).
export function compareFinished(view: PageView): boolean {
  let url: URL;
  try {
    url = new URL(view.url);
  } catch {
    return false;
  }
  if (url.pathname !== "/compare") return false;
  return parseCompareIds(url.searchParams.get("ids") ?? undefined).ids.length >= 2 && outcomeSeen(view.text);
}

// P2: the flyer photo panel is open (the photo is never used).
export function flyerStarted(view: PageView): boolean {
  return view.elements.some((e) => /^take or choose a photo$/i.test(e.name));
}

// P3: the judge's one-sentence summary names all three ideas (graded by the scoring call, combined here).
export function judgeFinished(g: { paidPrograms: boolean; comingHome: boolean; whereTheyLed: boolean }): boolean {
  return g.paidPrograms && g.comingHome && g.whereTheyLed;
}

// Rubric: finished is 3–5, not finished is 1–2. The model's number is clamped into the band the code decided.
export function finalScore(model: number, finished: boolean): number {
  const [lo, hi] = finished ? [3, 5] : [1, 2];
  if (!Number.isFinite(model)) return lo;
  return Math.min(hi, Math.max(lo, Math.round(model)));
}
