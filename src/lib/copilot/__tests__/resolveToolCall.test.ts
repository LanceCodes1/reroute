import { describe, expect, it } from "vitest";
import { checkReply } from "../replyCheck";
import { resolveToolCall, type ResolveContext } from "../resolveToolCall";

const programs = [
  { id: "prog-cashout-crew", name: "CashOut Crew" },
  { id: "prog-night-aide", name: "Overnight Resident Aide" },
  { id: "prog-peer-support", name: "Peer Support Specialist Scholarship" },
  { id: "prog-big-rig", name: "Big Rig Academy" },
];
const ctx = (over: Partial<ResolveContext> = {}): ResolveContext => ({ page: "browse", programs, currentIds: [], flyerEnabled: true, ...over });
const call = (name: string, input: Record<string, unknown> = {}) => ({ name, input: { reply: "Sure thing.", ...input } });

describe("go_to", () => {
  it("programs and routes", () => {
    const a = resolveToolCall(call("go_to", { page: "programs" }), ctx());
    expect(a.action).toMatchObject({ href: "/programs", doing: "Ari is opening Browse…" });
    expect(resolveToolCall(call("go_to", { page: "routes" }), ctx()).action).toMatchObject({ href: "/routes", doing: "Ari is opening Sample routes…" });
  });
  it("compare opens with the picks it already has", () => {
    const a = resolveToolCall(call("go_to", { page: "compare" }), ctx({ currentIds: ["prog-cashout-crew", "prog-night-aide"] }));
    expect(a.action).toMatchObject({ href: "/compare?ids=prog-cashout-crew,prog-night-aide", doing: "Ari is opening Compare…" });
  });
  it("compare with fewer than 2 picks never picks for the person: it opens Browse", () => {
    const a = resolveToolCall(call("go_to", { page: "compare" }), ctx({ currentIds: ["prog-cashout-crew"] }));
    expect(a.action?.href).toBe("/programs");
    expect(a.reply).toMatch(/pick/i);
    expect(a.source).toBe("safe");
  });
  it("flyer drop opens /flyer-drop", () => {
    expect(resolveToolCall(call("go_to", { page: "flyer_drop" }), ctx()).action).toMatchObject({ href: "/flyer-drop", doing: "Ari is opening Send a flyer…" });
  });
  it("flyer drop off: no action", () => {
    const a = resolveToolCall(call("open_flyer_drop"), ctx({ flyerEnabled: false }));
    expect(a.action).toBeNull();
    expect(a.source).toBe("safe");
  });
  it.each(["admin", "navigator", "/navigator", "https://evil.example", "compare; DROP", "", 7, null])("rejects page %j", (page) => {
    const a = resolveToolCall(call("go_to", { page }), ctx());
    expect(a.action).toBeNull();
    expect(a.source).toBe("safe");
  });
});

describe("open_flyer_drop", () => {
  it("opens the participant page", () => {
    expect(resolveToolCall(call("open_flyer_drop"), ctx()).action?.href).toBe("/flyer-drop");
  });
});

describe("pick_programs", () => {
  it("sets this tab's picks from names matched on the server, and offers Compare", () => {
    const a = resolveToolCall(call("pick_programs", { names: ["cashout crew", "night aide"] }), ctx());
    expect(a.action).toMatchObject({ picks: ["prog-cashout-crew", "prog-night-aide"], href: null });
    expect(a.offer).toMatchObject({ href: "/compare?ids=prog-cashout-crew,prog-night-aide", label: "Open Compare" });
    expect(a.source).toBe("model");
  });
  it("one program: picks it, no Compare offer", () => {
    const a = resolveToolCall(call("pick_programs", { names: ["big rig"] }), ctx());
    expect(a.action?.picks).toEqual(["prog-big-rig"]);
    expect(a.offer).toBeNull();
  });
  it("an unknown or retired name: no picks changed, says so, offers Browse", () => {
    const a = resolveToolCall(call("pick_programs", { names: ["CashOut Crew", "Retired Thing"] }), ctx());
    expect(a.action).toBeNull();
    expect(a.offer?.href).toBe("/programs");
    expect(a.reply).toMatch(/couldn't find/i);
  });
  it("no names: nothing", () => {
    expect(resolveToolCall(call("pick_programs", { names: [] }), ctx()).action).toBeNull();
  });
});

describe("open_compare / open_stack / open_ask_ari", () => {
  it("open_compare by names keeps the order named", () => {
    const a = resolveToolCall(call("open_compare", { names: ["night aide", "cashout crew", "big rig"] }), ctx());
    expect(a.action?.href).toBe("/compare?ids=prog-night-aide,prog-cashout-crew,prog-big-rig");
    expect(a.action?.picks).toEqual(["prog-night-aide", "prog-cashout-crew", "prog-big-rig"]);
  });
  it("open_compare with no names uses the page's ids", () => {
    const a = resolveToolCall(call("open_compare"), ctx({ page: "stack", currentIds: ["prog-cashout-crew", "prog-big-rig"] }));
    expect(a.action?.href).toBe("/compare?ids=prog-cashout-crew,prog-big-rig");
  });
  it("open_compare with fewer than 2: Browse, fixed words", () => {
    const a = resolveToolCall(call("open_compare", { names: ["cashout crew"] }), ctx());
    expect(a.action?.href).toBe("/programs");
    expect(a.source).toBe("safe");
  });
  it("open_stack uses the first two", () => {
    const a = resolveToolCall(call("open_stack", { names: ["cashout crew", "night aide", "big rig"] }), ctx());
    expect(a.action).toMatchObject({ href: "/stack?ids=prog-cashout-crew,prog-night-aide", doing: "Ari is opening Build my stack…" });
  });
  it("open_stack with fewer than 2 just opens the page", () => {
    expect(resolveToolCall(call("open_stack"), ctx()).action?.href).toBe("/stack");
  });
  it("open_ask_ari pre-fills the question and never sends it", () => {
    const a = resolveToolCall(call("open_ask_ari", { names: ["cashout crew", "night aide"], question: "I need money this week" }), ctx());
    expect(a.action?.href).toBe("/ari?ids=prog-cashout-crew,prog-night-aide&q=I%20need%20money%20this%20week");
    expect(a.action?.doing).toBe("Ari is opening Ask Ari…");
    expect(a.reply).toMatch(/Ask/);
  });
  it("open_ask_ari: the question is trimmed, cut to 300 characters and stripped of control characters", () => {
    const a = resolveToolCall(call("open_ask_ari", { names: ["cashout crew", "night aide"], question: `  hi\u0000\n${"x".repeat(400)}` }), ctx());
    const q = new URL(a.action!.href!, "https://x.test").searchParams.get("q")!;
    expect(q.length).toBeLessThanOrEqual(300);
    expect(q).not.toMatch(/[\u0000-\u001f]/);
  });
  it("open_ask_ari with fewer than 2 programs: Browse first", () => {
    expect(resolveToolCall(call("open_ask_ari", { question: "hi" }), ctx()).action?.href).toBe("/programs");
  });
});

describe("explain_page and refuse", () => {
  it("explain_page: words only, optional offer", () => {
    const a = resolveToolCall(call("explain_page", { reply: "Each box is one program.", offer_page: "stack" }), ctx({ page: "compare", currentIds: ["prog-cashout-crew", "prog-big-rig"] }));
    expect(a.action).toBeNull();
    expect(a.offer).toMatchObject({ href: "/stack?ids=prog-cashout-crew,prog-big-rig", label: "Open Build my stack" });
    expect(a.reply).toBe("Each box is one program.");
  });
  it("explain_page without an offer", () => {
    expect(resolveToolCall(call("explain_page", { reply: "Pay is the first row." }), ctx({ page: "compare" })).offer).toBeNull();
  });
  it("ranking: the fixed line plus Compare", () => {
    const a = resolveToolCall(call("refuse", { kind: "ranking", reply: "Take the first one!" }), ctx({ currentIds: ["prog-cashout-crew", "prog-night-aide"] }));
    expect(a.reply).toBe("I don't pick for you, but I can show you how they compare.");
    expect(a.action?.href).toBe("/compare?ids=prog-cashout-crew,prog-night-aide");
  });
  it("ranking with nothing picked: still never picks; sends to Browse", () => {
    const a = resolveToolCall(call("refuse", { kind: "ranking" }), ctx());
    expect(a.reply).toMatch(/I don't pick for you/);
    expect(a.action?.href).toBe("/programs");
  });
  it("off topic: fixed line, no action", () => {
    const a = resolveToolCall(call("refuse", { kind: "off_topic", reply: "Here is a recipe" }), ctx());
    expect(a.action).toBeNull();
    expect(a.reply).not.toMatch(/recipe/);
  });
});

describe("explain_page when the model's sentence fails the check", () => {
  it("falls back to a fixed, useful line for THAT page, never a generic one", async () => {
    const { checkReply } = await import("../replyCheck");
    const { SAFE_EXPLAIN } = await import("../resolveToolCall");
    const lines = new Set<string>();
    for (const page of ["browse", "program", "compare", "stack", "routes", "flyer"] as const) {
      const a = resolveToolCall({ name: "explain_page", input: { reply: "It pays $20 and 3 of 11 got jobs, 90 days." } }, ctx({ page }));
      expect(a.reply).toBe(SAFE_EXPLAIN[page]);
      expect(a.source).toBe("safe");
      expect(checkReply(a.reply).ok, page).toBe(true);
      lines.add(a.reply);
    }
    expect(lines.size).toBe(6);
  });
});

describe("what the model can never do", () => {
  it("an unknown tool, a missing call or garbage does nothing", () => {
    for (const c of [{ name: "delete_program", input: { id: "x" } }, { name: "go_to", input: "compare" }, { name: 5, input: {} }, null, undefined]) {
      const a = resolveToolCall(c as never, ctx());
      expect(a.action).toBeNull();
      expect(a.source).toBe("safe");
    }
  });
  it("extra fields such as an href are ignored: hrefs are built only from the fixed list", () => {
    const a = resolveToolCall(call("go_to", { page: "routes", href: "https://evil.example", url: "javascript:alert(1)" }), ctx());
    expect(a.action?.href).toBe("/routes");
  });
  it("a reply with a number, money, a ranking word or a link is swapped for a fixed line", () => {
    for (const reply of ["It pays $20 an hour.", "CashOut is the best.", "Take 2 of them.", "See https://evil.example", "I recommend Big Rig."]) {
      const a = resolveToolCall({ name: "go_to", input: { page: "routes", reply } }, ctx());
      expect(a.reply).not.toBe(reply);
      expect(a.source).toBe("safe");
      expect(a.action?.href).toBe("/routes"); // the action itself is still fine
    }
  });
  it("every fixed line passes the reply check", async () => {
    const { checkReply } = await import("../replyCheck");
    const { FIXED_LINES } = await import("../resolveToolCall");
    for (const line of Object.values(FIXED_LINES)) expect(checkReply(line).ok, line).toBe(true);
  });
});

// Lock-day demo bug (Dec 15): on /compare, picking programs offered "Open Compare" to the same or a near-same address and the tap did nothing useful.
// Lance, Dec 15 (Option B, Browse version): on /compare these answers are code-built lines with Open Browse, never the model's sentence.
describe("pick_programs / open_compare on /compare", () => {
  const trio = ["prog-cashout-crew", "prog-night-aide", "prog-peer-support"];
  const onCompare = (ids: string[], progs = programs) => ctx({ page: "compare", currentIds: ids, programs: progs });
  const BROWSE = { label: "Open Browse", href: "/programs" };
  const early = programs.map((p) => ({ ...p, paysEarly: p.id !== "prog-peer-support" })); // all but Peer Support pay early
  it("every id already shown: the 'already side by side' line, picks set, offer Open Browse", () => {
    const a = resolveToolCall(call("pick_programs", { reply: "Here are the programs that pay right away.", names: ["CashOut Crew", "Overnight Resident Aide", "Peer Support Specialist Scholarship"] }), onCompare(trio));
    expect(a.reply).toBe("They're already side by side here: CashOut Crew, Overnight Resident Aide and Peer Support Specialist Scholarship. Tap Open Browse to see them with every other program.");
    expect(a.source).toBe("safe");
    expect(a.action).toMatchObject({ href: null, picks: trio });
    expect(a.offer).toMatchObject(BROWSE);
  });
  it("two names, a subset of the shown ones: 'A and B', in the order matched", () => {
    const a = resolveToolCall(call("pick_programs", { names: ["night aide", "cashout crew"] }), onCompare(trio));
    expect(a.reply).toBe("They're already side by side here: Overnight Resident Aide and CashOut Crew. Tap Open Browse to see them with every other program.");
    expect(a.action?.picks).toEqual(["prog-night-aide", "prog-cashout-crew"]);
  });
  it("the money-fast set that is not all shown: 'These pay early' with Open Browse, never Open Compare", () => {
    const a = resolveToolCall(call("pick_programs", { reply: "Ari can tick a few programs.", names: ["cashout crew", "night aide", "big rig"] }), onCompare(["prog-cashout-crew", "prog-night-aide", "prog-peer-support"], early));
    expect(a.reply).toBe("These pay early: CashOut Crew, Overnight Resident Aide and Big Rig Academy. Tap Open Browse to see them ticked.");
    expect(a.source).toBe("safe");
    expect(a.action).toMatchObject({ href: null, picks: ["prog-cashout-crew", "prog-night-aide", "prog-big-rig"] });
    expect(a.offer).toMatchObject(BROWSE);
  });
  it("any other pick on /compare: 'Here they are' with Open Browse", () => {
    const a = resolveToolCall(call("pick_programs", { reply: "Done.", names: ["big rig", "peer support"] }), onCompare(["prog-cashout-crew", "prog-night-aide"], early));
    expect(a.reply).toBe("Here they are: Big Rig Academy and Peer Support Specialist Scholarship. Tap Open Browse to see them ticked.");
    expect(a.offer).toMatchObject(BROWSE);
    expect(a.action?.picks).toEqual(["prog-big-rig", "prog-peer-support"]);
  });
  it("a single pick on /compare gets the same treatment", () => {
    const a = resolveToolCall(call("pick_programs", { names: ["big rig"] }), onCompare(trio));
    expect(a.reply).toBe("Here they are: Big Rig Academy. Tap Open Browse to see them ticked.");
    expect(a.offer).toMatchObject(BROWSE);
  });
  it("open_compare by names on /compare: the same lines, never Open Compare", () => {
    const a = resolveToolCall(call("open_compare", { reply: "Here is the comparison.", names: ["cashout crew", "night aide", "peer support"] }), onCompare(trio));
    expect(a.reply).toMatch(/^They're already side by side here: /);
    expect(a.offer).toMatchObject(BROWSE);
    expect(a.action).toMatchObject({ href: null, picks: trio });
    const b = resolveToolCall(call("open_compare", { names: ["big rig", "cashout crew"] }), onCompare(trio));
    expect(b.reply).toBe("Here they are: Big Rig Academy and CashOut Crew. Tap Open Browse to see them ticked.");
    expect(b.offer?.href).toBe("/programs");
  });
  it("every line passes the word check", () => {
    for (const names of [["cashout crew", "night aide"], ["big rig"]]) expect(checkReply(resolveToolCall(call("pick_programs", { names }), onCompare(trio, early)).reply).ok).toBe(true);
  });
  it("off /compare nothing changes: the same picks still offer Compare", () => {
    const a = resolveToolCall(call("pick_programs", { names: ["cashout crew", "night aide"] }), ctx({ page: "browse", currentIds: ["prog-cashout-crew", "prog-night-aide"] }));
    expect(a.offer?.href).toBe("/compare?ids=prog-cashout-crew,prog-night-aide");
    expect(a.source).toBe("model");
  });
  it("Ari's own go_to Browse on /compare is untouched", () => {
    const a = resolveToolCall(call("go_to", { page: "programs" }), onCompare(trio));
    expect(a.action).toMatchObject({ href: "/programs", label: "Open Browse" });
    expect(a.source).toBe("model");
  });
  it("unknown names on /compare keep the existing 'couldn't find' answer", () => {
    const a = resolveToolCall(call("pick_programs", { names: ["cashout crew", "Retired Thing"] }), onCompare(trio));
    expect(a.reply).toMatch(/couldn't find/i);
  });
});
