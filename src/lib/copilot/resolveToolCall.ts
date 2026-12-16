import { buildCompareHref, MAX_PICKS } from "@/lib/comparePick";
import { ariHref } from "@/lib/ariPage";
import { matchPrograms, type NamedProgram } from "./matchPrograms";
import { checkReply } from "./replyCheck";
import type { CopilotPageKey } from "./pages";

// What the browser may do: navigate to a server-built href and/or set this tab's compare picks. Nothing else exists.
export type CopilotAct = { label: string; doing: string; href: string | null; picks: string[] | null };
export type CopilotAnswer = { reply: string; action: CopilotAct | null; offer: CopilotAct | null; source: "model" | "safe" };
export type ToolCall = { name: string; input: unknown };
export type ResolveContext = { page: CopilotPageKey; programs: NamedProgram[]; currentIds: string[]; flyerEnabled: boolean };

// Code owns these words. Every one passes checkReply (tested).
export const FIXED_LINES = {
  fallback: "I couldn't work that out. The buttons on this page can still help.",
  notFound: "I couldn't find one of those programs. Here are the ones you can pick from.",
  needSome: "Pick a few programs first, then I'll open it for you.",
  ranking: "I don't pick for you, but I can show you how they compare.",
  rankingNone: "I don't pick for you. Choose a few programs and I can show you how they compare.",
  offTopic: "I can help you around Reroute. Want to browse the programs?",
  flyerOff: "Send a flyer isn't available right now.",
  picked: "Done. Those are picked now.",
  askReady: "Your question is ready on the Ask Ari page. Press Ask when you want an answer.",
  explain: "I can tell you about this page. What would you like to know?",
} as const;

// When the model's explanation breaks the word rules, the page's own fixed explanation is used: useful, never generic.
export const SAFE_EXPLAIN: Record<CopilotPageKey, string> = {
  browse: "This is Browse, a list of sample programs. Tick Compare on a few, then open Compare to see them side by side.",
  program: "This is one program's own page, with its pay, length and what it asks of you. You can add it to Compare from here.",
  compare: "Each box is one program, and pay is always the first row. The chart shows pay over time, and no program is favored.",
  stack: "Pick a first program and a start month, then a second that starts later. Your first year shows below, and a dashed line means no pay that month.",
  routes: "These are sample roads with turning points along the way. Scroll down to see them side by side.",
  flyer: "Snap or pick a photo of a flyer, or try a sample. A navigator checks it before it goes live.",
};

export const TOOL_NAMES = ["go_to", "pick_programs", "open_compare", "open_stack", "open_flyer_drop", "open_ask_ari", "explain_page", "refuse"] as const;
export const isToolName = (n: unknown): n is (typeof TOOL_NAMES)[number] => typeof n === "string" && (TOOL_NAMES as readonly string[]).includes(n);

const PAGES = { programs: ["Browse", "/programs"], compare: ["Compare", ""], stack: ["Build my stack", ""], routes: ["Sample routes", "/routes"], flyer_drop: ["Send a flyer", "/flyer-drop"] } as const;
type PageName = keyof typeof PAGES;
const isPage = (v: unknown): v is PageName => typeof v === "string" && Object.prototype.hasOwnProperty.call(PAGES, v);

const open = (label: string, href: string, picks: string[] | null = null): CopilotAct => ({ label: `Open ${label}`, doing: `Ari is opening ${label}…`, href, picks });
const BROWSE = () => open("Browse", "/programs");
const stackHref = (ids: string[]) => (ids.length >= 2 ? `/stack?ids=${ids.slice(0, 2).map(encodeURIComponent).join(",")}` : "/stack");
const cleanQuestion = (q: unknown) => (typeof q === "string" ? q.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, 300) : "");
const safe = (reply: string, action: CopilotAct | null = null, offer: CopilotAct | null = null): CopilotAnswer => ({ reply, action, offer, source: "safe" });

// The model's own sentence is used only if it passes the check; otherwise the fixed line for that action.
function words(input: Record<string, unknown>, fixed: string, action: CopilotAct | null, offer: CopilotAct | null = null): CopilotAnswer {
  return checkReply(input.reply).ok ? { reply: (input.reply as string).trim(), action, offer, source: "model" } : safe(fixed, action, offer);
}

// Turns the model's one tool call into something the browser may run. Unknown tools, pages and names do nothing.
export function resolveToolCall(call: ToolCall | null | undefined, ctx: ResolveContext): CopilotAnswer {
  if (!call || !isToolName(call.name) || typeof call.input !== "object" || call.input === null) return safe(FIXED_LINES.fallback);
  const input = call.input as Record<string, unknown>;
  const names = input.names;
  const named = Array.isArray(names) && names.length > 0 ? matchPrograms(names, ctx.programs) : null;
  const idsOrCurrent = (): { ids: string[]; unknown: boolean } =>
    named ? { ids: named.ids, unknown: named.unknown.length > 0 } : { ids: ctx.currentIds.slice(0, MAX_PICKS), unknown: false };

  switch (call.name) {
    case "go_to": {
      if (!isPage(input.page)) return safe(FIXED_LINES.fallback);
      return goTo(input.page, input, ctx);
    }
    case "open_flyer_drop":
      return goTo("flyer_drop", input, ctx);
    case "pick_programs": {
      if (!named || named.ids.length === 0 || named.unknown.length > 0) {
        return named && named.ids.length + named.unknown.length > 0 ? safe(FIXED_LINES.notFound, null, BROWSE()) : safe(FIXED_LINES.fallback);
      }
      const ids = named.ids;
      if (ctx.page === "compare") return onCompare(ids, ctx);
      const picks: CopilotAct = { label: "Select programs", doing: "Ari is selecting those programs…", href: null, picks: ids };
      return words(input, FIXED_LINES.picked, picks, ids.length >= 2 ? open("Compare", buildCompareHref(ids)) : null);
    }
    case "open_compare": {
      const { ids, unknown } = idsOrCurrent();
      if (unknown) return safe(FIXED_LINES.notFound, null, BROWSE());
      if (named && ids.length >= 2 && ctx.page === "compare") return onCompare(ids, ctx);
      if (ids.length < 2) return safe(FIXED_LINES.needSome, BROWSE());
      return words(input, "Here is the comparison.", open("Compare", buildCompareHref(ids), named ? ids : null));
    }
    case "open_stack": {
      const { ids, unknown } = idsOrCurrent();
      if (unknown) return safe(FIXED_LINES.notFound, null, BROWSE());
      return words(input, "Here is Build my stack.", open("Build my stack", stackHref(ids)));
    }
    case "open_ask_ari": {
      const { ids, unknown } = idsOrCurrent();
      if (unknown) return safe(FIXED_LINES.notFound, null, BROWSE());
      if (ids.length < 2) return safe(FIXED_LINES.needSome, BROWSE());
      const q = cleanQuestion(input.question);
      // Pre-filled only: the person presses Ask. The words are always ours.
      return safe(FIXED_LINES.askReady, open("Ask Ari", ariHref(ids) + (q ? `&q=${encodeURIComponent(q)}` : "")));
    }
    case "explain_page": {
      let offer: CopilotAct | null = null;
      if (isPage(input.offer_page)) {
        const { ids } = idsOrCurrent();
        const offered = goTo(input.offer_page, {}, { ...ctx, currentIds: ids });
        // A Compare offer needs 2+ programs; otherwise no offer (never a stand-in pick).
        offer = offered.action && (input.offer_page !== "compare" || offered.action.href?.startsWith("/compare")) ? offered.action : null;
      }
      return words(input, SAFE_EXPLAIN[ctx.page], null, offer);
    }
    case "refuse": {
      if (input.kind === "ranking") {
        const ids = ctx.currentIds.slice(0, MAX_PICKS);
        return ids.length >= 2 ? safe(FIXED_LINES.ranking, open("Compare", buildCompareHref(ids))) : safe(FIXED_LINES.rankingNone, BROWSE());
      }
      return safe(FIXED_LINES.offTopic, null, BROWSE());
    }
  }
}

// On /compare an offer to open Compare would go to the same or a near-same page and look like nothing happened (Lance, Dec 15). Code-built words, Open Browse.
const joinNames = (n: string[]) => (n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}` : (n[0] ?? ""));
function onCompare(ids: string[], ctx: ResolveContext): CopilotAnswer {
  const byId = new Map(ctx.programs.map((p) => [p.id, p]));
  const list = joinNames(ids.map((id) => byId.get(id)?.name ?? ""));
  const line = ids.every((id) => ctx.currentIds.includes(id))
    ? `They're already side by side here: ${list}. Tap Open Browse to see them with every other program.`
    : ids.every((id) => byId.get(id)?.paysEarly)
      ? `These pay early: ${list}. Tap Open Browse to see them ticked.`
      : `Here they are: ${list}. Tap Open Browse to see them ticked.`;
  return safe(line, { label: "Select programs", doing: "Ari is selecting those programs…", href: null, picks: ids }, BROWSE());
}

function goTo(page: PageName, input: Record<string, unknown>, ctx: ResolveContext): CopilotAnswer {
  const [label, fixedHref] = PAGES[page];
  const opening = `Opening ${label}.`;
  if (page === "flyer_drop" && !ctx.flyerEnabled) return safe(FIXED_LINES.flyerOff);
  if (page === "compare") {
    const ids = ctx.currentIds.slice(0, MAX_PICKS);
    return ids.length >= 2 ? words(input, opening, open(label, buildCompareHref(ids))) : safe(FIXED_LINES.needSome, BROWSE());
  }
  if (page === "stack") return words(input, opening, open(label, stackHref(ctx.currentIds)));
  return words(input, opening, open(label, fixedHref));
}
