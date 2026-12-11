import { copilotDailyCheck, type DailyCount, type createLimiter } from "./limits";
import { copilotPage, idsOnPage, type CopilotPageKey } from "./pages";
import { buildSystemPrompt } from "./prompt";
import { FIXED_LINES, isToolName, resolveToolCall, type CopilotAct, type ToolCall } from "./resolveToolCall";
import type { NamedProgram } from "./matchPrograms";

export const MAX_MESSAGE_CHARS = 300;
export const MODEL_TIMEOUT_MS = 6_000;
const ID_SHAPE = /^[A-Za-z0-9_-]{1,64}$/;

export type CopilotClient = {
  choose(args: { system: string; messages: { role: "user" | "assistant"; content: string }[]; signal: AbortSignal }): Promise<ToolCall | null>;
};

export type CopilotDeps = {
  disabled: boolean;
  getUserId: () => Promise<string | null>;
  getPrograms: () => Promise<NamedProgram[]>;
  getPrivateMetadata: (userId: string) => Promise<unknown>;
  saveCount: (userId: string, next: DailyCount) => Promise<void>;
  limiter: ReturnType<typeof createLimiter>;
  client: CopilotClient | null;
  flyerEnabled: boolean;
  now: () => Date;
  defer: (work: () => Promise<unknown>) => void; // runs after the answer is sent
};

export type CopilotResponse =
  | { kind: "ok"; reply: string; action: CopilotAct | null; offer: CopilotAct | null; source: "model" | "safe" }
  | { kind: "fallback"; reply: string; action: null; offer: null }
  | { kind: "signed_out" }
  | { kind: "off" }
  | { kind: "bad_request" }
  | { kind: "limit"; reason: "minute" | "daily" | "global"; reply: string }
  | { kind: "unavailable"; reply: string };

const LIMIT_LINES = {
  minute: "That was a lot at once. Give me a minute and try again.",
  daily: "I've reached my limit for today. The buttons on this page still work.",
  global: "Ari Copilot is resting for now. The buttons on this page still work.",
  unavailable: "Ari Copilot isn't available right now. The buttons on this page still work.",
} as const;

type Parsed = { message: string; page: CopilotPageKey; pathname: string; search: string; picks: string[]; history: { role: "user" | "assistant"; content: string }[] };

// The wrapper tags can't be closed from inside the person's words.
const stripTags = (s: string): string => {
  let out = s;
  for (let prev = ""; prev !== out; ) {
    prev = out;
    out = out.replace(/<\/?(?:request|earlier)>/gi, ""); // repeated, so "<</request>/request>" can't rebuild a tag
  }
  return out.replace(/</g, "‹");
};

function parse(body: unknown): Parsed | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  if (typeof b.message !== "string") return null;
  const message = stripTags(b.message).trim();
  if (message === "" || b.message.length > MAX_MESSAGE_CHARS) return null;
  if (typeof b.pathname !== "string") return null;
  const page = copilotPage(b.pathname);
  if (!page) return null;
  const search = typeof b.search === "string" ? b.search.slice(0, 500) : "";
  if (!Array.isArray(b.picks)) return null;
  const picks = b.picks.filter((v): v is string => typeof v === "string" && ID_SHAPE.test(v)).slice(0, 3);
  const history: Parsed["history"] = [];
  if (Array.isArray(b.history)) {
    for (const h of b.history.slice(-2)) {
      const m = h as { role?: unknown; content?: unknown };
      if ((m?.role === "user" || m?.role === "assistant") && typeof m.content === "string") {
        history.push({ role: m.role, content: stripTags(m.content).slice(0, 120) });
      }
    }
  }
  return { message, page, pathname: b.pathname, search, picks, history };
}

// One user message: the last turn (if any) quoted as plain text, then the request. Roles from the browser are never used,
// so nobody can forge an earlier "assistant" turn.
function buildMessages(p: Parsed): { role: "user" | "assistant"; content: string }[] {
  const earlier = p.history.map((h) => `${h.role === "user" ? "Person" : "Ari"}: ${h.content}`).join("\n");
  const content = `${earlier ? `<earlier>\n${earlier}\n</earlier>\n` : ""}<request>${p.message}</request>`;
  return [{ role: "user", content }];
}

async function withTimeout(client: CopilotClient, args: Omit<Parameters<CopilotClient["choose"]>[0], "signal">): Promise<ToolCall | null> {
  const ctl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      ctl.abort();
      reject(new Error("timeout"));
    }, MODEL_TIMEOUT_MS);
  });
  try {
    return await Promise.race([client.choose({ ...args, signal: ctl.signal }), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// The whole server side of Ari Copilot, with everything outside injected so tests use a stand-in for Claude.
export async function runCopilot(deps: CopilotDeps, body: unknown): Promise<{ status: number; body: CopilotResponse }> {
  if (deps.disabled) return { status: 404, body: { kind: "off" } };

  let userId: string | null = null;
  try {
    userId = await deps.getUserId();
  } catch {
    userId = null; // can't tell who: treated as signed out
  }
  if (!userId) return { status: 401, body: { kind: "signed_out" } };

  const parsed = parse(body);
  if (!parsed) return { status: 400, body: { kind: "bad_request" } };

  const now = deps.now();
  const burst = deps.limiter.check(userId, now);
  if (burst !== "ok") return { status: 429, body: { kind: "limit", reason: burst, reply: LIMIT_LINES[burst] } };

  let programs: NamedProgram[];
  let daily: ReturnType<typeof copilotDailyCheck>;
  try {
    const [meta, list] = await Promise.all([deps.getPrivateMetadata(userId), deps.getPrograms()]);
    daily = copilotDailyCheck(meta, now);
    programs = list;
  } catch {
    return { status: 503, body: { kind: "unavailable", reply: LIMIT_LINES.unavailable } }; // fail closed: no model call
  }
  if (!daily.allowed) return { status: 429, body: { kind: "limit", reason: "daily", reply: LIMIT_LINES.daily } };
  const next = daily.next;
  deps.defer(() => deps.saveCount(userId!, next).catch(() => {}));

  const fallback = (): { status: number; body: CopilotResponse } => ({ status: 200, body: { kind: "fallback", reply: FIXED_LINES.fallback, action: null, offer: null } });
  if (!deps.client) return fallback();

  // What is on screen: the ids in the address on Compare / Stack / a program page, else this tab's picks. Active programs only.
  const activeIds = new Set(programs.map((p) => p.id));
  const onPage = idsOnPage(parsed.page, parsed.pathname, parsed.search).filter((id) => activeIds.has(id));
  const currentIds = (onPage.length > 0 ? onPage : parsed.picks.filter((id) => activeIds.has(id))).slice(0, 3);
  const nameOf = new Map(programs.map((p) => [p.id, p.name]));
  const system = buildSystemPrompt({ page: parsed.page, programs, currentNames: currentIds.map((id) => nameOf.get(id)!), flyerEnabled: deps.flyerEnabled });

  let call: ToolCall | null;
  try {
    call = await withTimeout(deps.client, { system, messages: buildMessages(parsed) });
  } catch {
    return fallback();
  }
  if (!call || !isToolName(call.name)) return fallback();

  const answer = resolveToolCall(call, { page: parsed.page, programs, currentIds, flyerEnabled: deps.flyerEnabled });
  return { status: 200, body: { kind: "ok", ...answer } };
}
