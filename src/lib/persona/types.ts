// Persona walkthrough (opt-in, e2e/persona): shared shapes. Pure data, no browser or network.

export type PageElement = {
  id: number; // the number the agent picks; the spec tags the element with data-persona-id
  role: string; // link, button, checkbox, textbox, searchbox, combobox, file, …
  name: string; // accessible name, trimmed
  href?: string | null;
  external?: boolean; // a link that leaves the site
  disabled?: boolean;
};

export type PageView = { url: string; title: string; text: string; elements: PageElement[] };

export const ACTIONS = ["click", "type", "scroll", "back", "done", "give_up"] as const;
export type ActionKind = (typeof ACTIONS)[number];

export type AgentAction = { action: ActionKind; target?: number; text?: string; thought: string; confusing_words: string[] };

export type Step = {
  n: number;
  action: ActionKind | "invalid";
  target?: string; // the element's name, never an id
  path: string; // where the step was taken
  thought: string;
  confusing: string[];
  outcome: "ok" | "blocked" | "invalid" | "error";
  note?: string;
};

export type Ended = "done" | "give_up" | "cap" | "time";

export type Persona = {
  key: "just-home" | "navigator" | "judge";
  title: string;
  persona: string;
  goal: string;
  viewport: { width: number; height: number; mobile: boolean };
  signIn?: "navigator";
  timeBudgetMs?: number;
};
