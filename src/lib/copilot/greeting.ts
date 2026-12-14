import type { CopilotPageKey } from "./pages";

// The spark's one-time hello: a short line per page, shown on the first visit to that page in a session (Lance, Dec 11).
export const GREETED_KEY = "reroute.copilotGreeted.v1";

export const GREETINGS: Record<CopilotPageKey, string> = {
  browse: "Want a quick tour of this page?",
  program: "Want this program explained?",
  compare: "Want help reading this comparison?",
  stack: "Want a hand building your stack?",
  routes: "Want a quick look at the roads?",
  flyer: "Need help sending a flyer?",
};

// Compare is all text and numbers the hello would sit on (Lance, Dec 14): no hello there.
export const skipsHello = (key: CopilotPageKey): boolean => key === "compare";

export const greetingFor = (key: CopilotPageKey): string => GREETINGS[key];

function parse(raw: string | null): string[] {
  try {
    const v: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export const hasGreeted = (raw: string | null, key: CopilotPageKey): boolean => parse(raw).includes(key);

export function markGreeted(raw: string | null, key: CopilotPageKey): string {
  const seen = parse(raw);
  return seen.includes(key) ? (raw as string) : JSON.stringify([...seen, key]);
}
