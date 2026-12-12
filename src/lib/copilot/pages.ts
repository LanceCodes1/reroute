import { guideFor } from "@/lib/guide";

export type CopilotPageKey = "browse" | "program" | "compare" | "stack" | "routes" | "flyer";

const ID_SHAPE = /^[A-Za-z0-9_-]{1,64}$/;

// Where Ari Copilot appears (Lance, Dec 10): Browse (and program pages), Compare, Build my stack, Routes, Send a flyer.
// Not on the landing page, About, What's next, the creator page, Admin, sign-in or /ari.
// A malformed % sequence is just not a page (never a crash).
function safeDecode(v: string): string {
  try {
    return decodeURIComponent(v);
  } catch {
    return "";
  }
}

export function copilotPage(pathname: string): CopilotPageKey | null {
  if (pathname === "/programs") return "browse";
  if (pathname === "/compare") return "compare";
  if (pathname === "/stack") return "stack";
  if (pathname === "/routes") return "routes";
  if (pathname === "/flyer-drop") return "flyer";
  const m = /^\/programs\/([^/]+)$/.exec(pathname);
  if (m && ID_SHAPE.test(safeDecode(m[1]))) return "program";
  return null;
}
export const copilotShownOn = (pathname: string): boolean => copilotPage(pathname) !== null;

// The program ids the page itself is about: the comparison's or stack's ids in the address, or a program page's own id.
export function idsOnPage(key: CopilotPageKey, pathname: string, search: string): string[] {
  if (key === "program") {
    const m = /^\/programs\/([^/]+)$/.exec(pathname);
    const id = m ? safeDecode(m[1]) : "";
    return ID_SHAPE.test(id) ? [id] : [];
  }
  if (key !== "compare" && key !== "stack") return [];
  const raw = new URLSearchParams(search).get("ids") ?? "";
  return raw.split(",").map((s) => s.trim()).filter((s) => ID_SHAPE.test(s)).slice(0, 3);
}

export const PAGE_LABEL: Record<CopilotPageKey, string> = {
  browse: "Browse",
  program: "a program's own page",
  compare: "Compare",
  stack: "Build my stack",
  routes: "Sample routes",
  flyer: "Send a flyer",
};

const GUIDE_PATH: Partial<Record<CopilotPageKey, string>> = { browse: "/programs", compare: "/compare", stack: "/stack", routes: "/routes" };

// What is on each screen, in plain words, for Ari's context. Followed by the page guide's own steps (the same words people get
// from "Show me how"), so the guide and Ari never disagree.
const DESCRIPTION: Record<CopilotPageKey, string> = {
  browse:
    "Browse lists every active sample program as a card: its pay (in its own unit), length and where it is. A person ticks Compare on a few, then opens Compare. Tapping a program's name opens its own page.",
  program:
    "One program's own page: pay, length, requirements, who verified it, and where people who went before it ended up (shown only when enough people reported). It has a Compare toggle.",
  compare:
    "Compare puts a few programs side by side. Pay is always the first row. Each box is one program. Where it led counts people who reported a job soon after leaving (hidden when too few people reported). The Path Builder chart shows projected pay over time. Nothing is ranked.",
  stack:
    "Build my stack: pick a first program and the month you'd start, then a second program that starts later. Below it, the first year's pay month by month. A dashed line means no pay that month; hatched means not enough info.",
  routes:
    "Sample routes: a few fictional roads (short-term income, steady training, combined pathway), each with turning points. Short-term income is built around quicker pay, steady training builds toward a lasting job, and the combined pathway joins them. All of them can be seen side by side for their first year.",
  flyer:
    "Send a flyer: snap or pick a photo of a program flyer, or try a sample. A draft is read from the photo, the person checks it, and a navigator checks it before it goes live. Anyone signed in can send one.",
};

// The model copies what it reads, and a reply may not hold a number: so the notes hold none (the guide's own "2 or 3" becomes "a few").
const NUMBER = /\b(?:\d+|two|three)(?:\s+(?:or|to)\s+(?:\d+|two|three))?\b/gi;
const noNumbers = (text: string) => text.replace(/\ball (?:three|two)\b/gi, "all of them").replace(NUMBER, "a few");

export function pageNotes(key: CopilotPageKey): string {
  const path = GUIDE_PATH[key];
  const guide = path ? guideFor(path) : null;
  const steps = guide ? guide.steps.map((s) => `- ${noNumbers(s.parts.map((p) => p.text).join(""))}`).join("\n") : "";
  return steps ? `${DESCRIPTION[key]}\nThe page's own guide says:\n${steps}` : DESCRIPTION[key];
}
