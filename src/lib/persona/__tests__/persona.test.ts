import { describe, expect, it } from "vitest";
import { checkAction } from "@/lib/persona/guard";
import { parseAction } from "@/lib/persona/action";
import { compareFinished, flyerStarted, outcomeSeen, judgeFinished, finalScore } from "@/lib/persona/finished";
import { runPersona, type Driver, type Brain } from "@/lib/persona/loop";
import { renderScorecard, stuckPoints, displayPath, lighthouseScores } from "@/lib/persona/scorecard";
import { PERSONAS } from "@/lib/persona/personas";
import type { PageView, PageElement, Step } from "@/lib/persona/types";

// Persona walkthrough (Lance, Dec 11). The guard is permission logic: the run is read-only on a shared prod database.
const el = (id: number, role: string, name: string, extra: Partial<PageElement> = {}): PageElement => ({ id, role, name, ...extra });
const view = (elements: PageElement[], url = "https://reroutenav.com/programs", text = ""): PageView => ({ url, title: "Reroute", text, elements });
const act = (action: string, target?: number, text?: string) => ({ action, target, text, thought: "t", confusing_words: [] });

describe("guard: never press a write or an Ari ask", () => {
  const blockedButtons = [
    "Send", "Send to a navigator", "Approve", "approve", "Reject", "Delete", "Submit", "Submit report", "Save", "Save changes",
    "Add program", "Un-retire", "Unretire", "Retire", "Sign out", "Ask", "Ask Ari", "Ask about these", "Ask Ari about these programs",
    "Take or choose a photo", "Try Northgate Urban Farm Crew (Sample flyer — fictional program)",
  ];
  for (const name of blockedButtons) {
    it(`blocks the button "${name}"`, () => {
      const v = view([el(1, "button", name)]);
      expect(checkAction(act("click", 1), v).ok).toBe(false);
    });
  }

  it("blocks write-word links too (a link named Delete or Approve)", () => {
    expect(checkAction(act("click", 1), view([el(1, "link", "Approve", { href: "/navigator" })])).ok).toBe(false);
    expect(checkAction(act("click", 1), view([el(1, "link", "Delete program", { href: "/x" })])).ok).toBe(false);
  });

  it("allows look-alikes and plain navigation", () => {
    for (const name of ["Compare", "Choose programs", "Browse", "Programs", "Sample routes", "Show me how", "Back to programs", "Send a flyer", "Ask Ari"]) {
      const role = name === "Compare" ? "checkbox" : "link";
      const v = view([el(1, role, name, { href: role === "link" ? "/x" : undefined })]);
      expect(checkAction(act("click", 1), v), name).toEqual({ ok: true });
    }
  });

  it("an 'Ask Ari' link is navigation (allowed); an 'Ask Ari' button is an ask (blocked)", () => {
    expect(checkAction(act("click", 1), view([el(1, "link", "Ask Ari", { href: "/ari" })])).ok).toBe(true);
    expect(checkAction(act("click", 1), view([el(1, "button", "Ask Ari")])).ok).toBe(false);
  });

  it("blocks suggested Ari questions (buttons on the Ari page)", () => {
    const v = view([el(1, "button", "Which one pays sooner?")], "https://reroutenav.com/ari");
    expect(checkAction(act("click", 1), v).ok).toBe(false);
  });

  it("blocks links that leave the site", () => {
    expect(checkAction(act("click", 1), view([el(1, "link", "Portfolio", { href: "https://example.com", external: true })])).ok).toBe(false);
  });

  it("blocks typing into Ari, question, email, password or code fields", () => {
    for (const name of ["Ask Ari a question", "Your question", "Email address", "Password", "Verification code", "Your situation (optional)"]) {
      expect(checkAction(act("type", 1, "hi"), view([el(1, "textbox", name)])).ok, name).toBe(false);
    }
  });

  it("allows typing into a plain search box", () => {
    expect(checkAction(act("type", 1, "welding"), view([el(1, "searchbox", "Search programs")]))).toEqual({ ok: true });
  });

  it("on sign-in or sign-up pages only links are allowed", () => {
    const v = view([el(1, "button", "Continue"), el(2, "link", "Back to Reroute", { href: "/" })], "https://reroutenav.com/sign-in");
    expect(checkAction(act("click", 1), v).ok).toBe(false);
    expect(checkAction(act("click", 2), v).ok).toBe(true);
  });

  it("blocks disabled elements and any file input", () => {
    expect(checkAction(act("click", 1), view([el(1, "button", "Next", { disabled: true })])).ok).toBe(false);
    expect(checkAction(act("click", 1), view([el(1, "file", "Photo")])).ok).toBe(false);
  });

  it("scroll, back, done and give_up need no target and are allowed", () => {
    for (const a of ["scroll", "back", "done", "give_up"]) expect(checkAction(act(a), view([])), a).toEqual({ ok: true });
  });
});

describe("parseAction", () => {
  const v = view([el(1, "link", "Browse", { href: "/programs" }), el(2, "searchbox", "Search")]);
  it("accepts a well-formed click and trims the notes", () => {
    const r = parseAction({ action: "click", target: 1, thought: " go ", confusing_words: [" Stack ", "", "x".repeat(80)] }, v);
    expect(r).toEqual({ ok: true, action: { action: "click", target: 1, thought: "go", confusing_words: ["Stack", "x".repeat(40)] } });
  });
  it("rejects an unknown action, a missing target, a target not on the page, and type without text", () => {
    expect(parseAction({ action: "teleport", thought: "", confusing_words: [] }, v).ok).toBe(false);
    expect(parseAction({ action: "click", thought: "", confusing_words: [] }, v).ok).toBe(false);
    expect(parseAction({ action: "click", target: 9, thought: "", confusing_words: [] }, v).ok).toBe(false);
    expect(parseAction({ action: "type", target: 2, thought: "", confusing_words: [] }, v).ok).toBe(false);
    expect(parseAction(null, v).ok).toBe(false);
    expect(parseAction("click 1", v).ok).toBe(false);
  });
  it("caps typed text at 100 characters and confusing words at 5", () => {
    const r = parseAction({ action: "type", target: 2, text: "a".repeat(300), thought: "", confusing_words: ["1", "2", "3", "4", "5", "6"] }, v);
    expect(r.ok && r.action.text?.length).toBe(100);
    expect(r.ok && r.action.confusing_words.length).toBe(5);
  });
});

describe("finished checks (code decides, not the model)", () => {
  const OUT = "3 of 6 got a job within 90 days of leaving";
  it("P1: /compare with 2+ ids and outcome lines on screen", () => {
    expect(compareFinished(view([], "https://reroutenav.com/compare?ids=a,b", OUT))).toBe(true);
    expect(compareFinished(view([], "https://reroutenav.com/compare?ids=a%2Cb%2Cc", "Not enough reports yet."))).toBe(true);
    expect(compareFinished(view([], "https://reroutenav.com/compare?ids=a", OUT))).toBe(false);
    expect(compareFinished(view([], "https://reroutenav.com/compare?ids=a,b", "Pick 2 or 3 programs"))).toBe(false);
    expect(compareFinished(view([], "https://reroutenav.com/programs?ids=a,b", OUT))).toBe(false);
  });
  it("P2: an outcome line seen, and the photo button on screen", () => {
    expect(outcomeSeen(OUT)).toBe(true);
    expect(outcomeSeen("Not enough reports yet — fewer than 3 known outcomes so far.")).toBe(true);
    expect(outcomeSeen("Programs")).toBe(false);
    expect(flyerStarted(view([el(1, "button", "Take or choose a photo")]))).toBe(true);
    expect(flyerStarted(view([el(1, "link", "Sign in")]))).toBe(false);
  });
  it("P3: the summary must name all three ideas", () => {
    expect(judgeFinished({ paidPrograms: true, comingHome: true, whereTheyLed: true })).toBe(true);
    expect(judgeFinished({ paidPrograms: true, comingHome: false, whereTheyLed: true })).toBe(false);
  });
  it("score: finished is 3 to 5, not finished is 1 to 2, whatever the model says", () => {
    expect(finalScore(5, true)).toBe(5);
    expect(finalScore(1, true)).toBe(3);
    expect(finalScore(5, false)).toBe(2);
    expect(finalScore(0, false)).toBe(1);
    expect(finalScore(Number.NaN, true)).toBe(3);
    expect(finalScore(4.6, true)).toBe(5);
  });
});

// A scripted stand-in for Claude, and a fake browser: the loop end to end with no network.
function fakeDriver(pages: Record<string, PageView>, start: string) {
  let at = start;
  const done: string[] = [];
  const driver: Driver = {
    async view() { return pages[at]; },
    async click(id) { done.push(`click ${id}`); const e = pages[at].elements.find((x) => x.id === id)!; if (e.href) at = e.href; },
    async type(id, text) { done.push(`type ${id} ${text}`); },
    async scroll() { done.push("scroll"); },
    async back() { done.push("back"); },
  };
  return { driver, done };
}
const script = (answers: unknown[]): Brain & { calls: number } => {
  const b = { calls: 0, async next() { return answers[Math.min(b.calls++, answers.length - 1)]; } };
  return b;
};

describe("runPersona with a Claude stand-in", () => {
  const pages: Record<string, PageView> = {
    "/": view([el(1, "link", "Browse", { href: "/programs" }), el(2, "button", "Send")], "https://reroutenav.com/", "Welcome"),
    "/programs": view([el(1, "link", "Home", { href: "/" })], "https://reroutenav.com/programs", "3 of 6 got a job within 90 days of leaving"),
  };

  it("a blocked press is refused, logged, never performed, and counts as a step", async () => {
    const { driver, done } = fakeDriver(pages, "/");
    const brain = script([act("click", 2), act("click", 1), { action: "done", thought: "ok", confusing_words: ["Stack"] }]);
    const r = await runPersona({ persona: PERSONAS[0], driver, brain, maxSteps: 25 });
    expect(done).toEqual(["click 1"]);
    expect(r.steps.map((s) => s.outcome)).toEqual(["blocked", "ok", "ok"]);
    expect(r.steps[0].target).toBe("Send");
    expect(r.ended).toBe("done");
    expect(r.outcomeSeen).toBe(true);
  });

  it("stops at the step cap", async () => {
    const { driver } = fakeDriver(pages, "/");
    const brain = script([{ action: "scroll", thought: "", confusing_words: [] }]);
    const r = await runPersona({ persona: PERSONAS[0], driver, brain, maxSteps: 25 });
    expect(r.steps).toHaveLength(25);
    expect(brain.calls).toBe(25);
    expect(r.ended).toBe("cap");
  });

  it("give_up ends the run; a malformed answer is an invalid step, not a crash", async () => {
    const { driver } = fakeDriver(pages, "/");
    const brain = script(["nonsense", { action: "give_up", thought: "lost", confusing_words: [] }]);
    const r = await runPersona({ persona: PERSONAS[0], driver, brain, maxSteps: 25 });
    expect(r.steps.map((s) => s.outcome)).toEqual(["invalid", "ok"]);
    expect(r.ended).toBe("give_up");
  });

  it("stops when the time budget runs out (the judge's 3 minutes)", async () => {
    const { driver } = fakeDriver(pages, "/");
    let t = 0;
    const brain = script([{ action: "scroll", thought: "", confusing_words: [] }]);
    const r = await runPersona({ persona: PERSONAS[2], driver, brain, maxSteps: 25, timeBudgetMs: 180_000, now: () => (t += 60_000) });
    expect(r.ended).toBe("time");
    expect(r.steps.length).toBeLessThan(25);
  });

  it("a driver error is logged as an error step and the run goes on", async () => {
    const { driver } = fakeDriver(pages, "/");
    driver.click = async () => { throw new Error("element detached"); };
    const brain = script([act("click", 1), { action: "done", thought: "", confusing_words: [] }]);
    const r = await runPersona({ persona: PERSONAS[0], driver, brain, maxSteps: 25 });
    expect(r.steps[0].outcome).toBe("error");
    expect(r.ended).toBe("done");
  });
});

describe("scorecard", () => {
  const steps: Step[] = [
    { n: 1, action: "click", target: "Browse", path: "/", thought: "find programs", confusing: [], outcome: "ok" },
    { n: 2, action: "click", target: "Send", path: "/programs/cmabc123def456ghi789jkl0", thought: "x", confusing: ["Stack", "stack"], outcome: "blocked" },
    { n: 3, action: "back", path: "/compare?ids=cmabc123def456ghi789jkl0,cmzzz123def456ghi789jkl9", thought: "lost", confusing: ["Turning points"], outcome: "ok" },
  ];

  it("paths hide program ids", () => {
    expect(displayPath("/programs/cmabc123def456ghi789jkl0")).toBe("/programs/[id]");
    expect(displayPath("/compare?ids=a1,b2,c3")).toBe("/compare (3 programs)");
    expect(displayPath("/")).toBe("/");
  });

  it("stuck points name blocked tries, going back, and how it ended", () => {
    const s = stuckPoints(steps, "cap");
    expect(s.some((x) => x.includes("step 2") && x.includes("blocked"))).toBe(true);
    expect(s.some((x) => x.includes("step 3") && x.includes("back"))).toBe(true);
    expect(s.some((x) => x.includes("25-step cap"))).toBe(true);
  });

  it("renders every section, dedupes confusing words, and never prints an email or an id", () => {
    const md = renderScorecard({
      meta: { date: "Dec 11, 2026, 9:00 PM PT", site: "https://reroutenav.com", commit: "762dee3", model: "claude-sonnet-5-5" },
      personas: [{ title: "Persona 1", persona: PERSONAS[0].persona, goal: PERSONAS[0].goal, viewport: "390×844", finished: false, score: 2, scoreWhy: "signed in as nav@example.com, lost", steps, ended: "cap" }],
      lighthouse: [{ path: "/", mode: "mobile", scores: { performance: 91, accessibility: 100, bestPractices: 96, seo: 100 } }],
    });
    for (const h of ["# Persona walkthrough scorecard", "Read-only run", "## Persona 1", "Finished: **no**", "Score: **2 / 5**", "### Steps", "### Where they got stuck", "### Confusing words", "## Lighthouse"]) expect(md).toContain(h);
    expect(md.match(/Stack/gi)?.length).toBe(1);
    expect(md).not.toMatch(/@[a-z0-9.-]+\.[a-z]{2,}/i);
    expect(md).not.toMatch(/cm[a-z0-9]{20,}/);
    expect(md).toContain("| / | mobile | 91 | 100 | 96 | 100 |");
  });

  it("no Lighthouse results: says so instead of an empty table", () => {
    const md = renderScorecard({ meta: { date: "d", site: "s", commit: "c", model: "m" }, personas: [], lighthouse: null });
    expect(md).toContain("Lighthouse: not run");
  });

  it("lighthouseScores reads the four categories as 0 to 100", () => {
    const lhr = { categories: { performance: { score: 0.913 }, accessibility: { score: 1 }, "best-practices": { score: 0.96 }, seo: { score: null } } };
    expect(lighthouseScores(lhr)).toEqual({ performance: 91, accessibility: 100, bestPractices: 96, seo: null });
  });
});

describe("personas", () => {
  it("three personas, Lance's words, with viewports", () => {
    expect(PERSONAS.map((p) => p.key)).toEqual(["just-home", "navigator", "judge"]);
    expect(PERSONAS[0].persona).toContain("Just home 3 weeks, new to smartphones, wants a program that pays now");
    expect(PERSONAS[0].goal).toContain("compare 2 programs");
    expect(PERSONAS[0].viewport).toEqual({ width: 390, height: 844, mobile: true });
    expect(PERSONAS[1].signIn).toBe("navigator");
    expect(PERSONAS[2].timeBudgetMs).toBe(180_000);
  });
});
