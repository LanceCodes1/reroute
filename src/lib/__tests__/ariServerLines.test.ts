// U33 part 2: Ari no longer writes stops and effort. Code fills them from the backup's lines before the check runs.
import { afterEach, describe, expect, it, vi } from "vitest";
import { askAri, type AriClient } from "@/lib/ari/askAri";
import { toAriInput } from "@/lib/ari/ariInput";
import { fallbackAnswer } from "@/lib/ari/fallbackAnswer";
import { ARI_ANSWER_SCHEMA, ARI_SYSTEM_PROMPT } from "@/lib/ari/prompt";
import { withServerLines } from "@/lib/ari/serverLines";
import { DEMO_IDS, HIDDEN_PAIR_IDS, seedComparison, seedProjection } from "./ariFixtures";

const demo = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS));
const hidden = toAriInput(seedComparison(HIDDEN_PAIR_IDS), seedProjection(HIDDEN_PAIR_IDS));
const backupLines = (input: typeof demo) => fallbackAnswer(input).paths.map((p) => ({ stops: p.stops, effort: p.effort }));

// An answer the way Ari now writes it: no stops, no effort.
function ariReply(input: typeof demo, extra: Record<string, string> = {}) {
  return JSON.stringify({
    summary: "You didn't say what matters most yet.",
    paths: input.programs.map((p) => ({ id: p.id, longView: `Look closer at ${p.name} if you can ask about the schedule.`, ...extra })),
    tradeoff: "Each path gives something and costs something.",
    questions: ["What does a typical week look like?", "When does the first payment arrive?"],
  });
}
const client = (reply: string): AriClient => ({ complete: async () => reply });

afterEach(() => vi.restoreAllMocks());

describe("withServerLines", () => {
  it("fills each path's stops and effort with the backup answer's lines", () => {
    const filled = JSON.parse(withServerLines(ariReply(demo), demo));
    expect(filled.paths.map((p: { stops: string; effort: string }) => ({ stops: p.stops, effort: p.effort }))).toEqual(backupLines(demo));
  });
  it("replaces anything Ari wrote in stops or effort (code owns those lines)", () => {
    const filled = JSON.parse(withServerLines(ariReply(demo, { stops: "Made up.", effort: "Made up." }), demo));
    expect(filled.paths[0].stops).toBe(backupLines(demo)[0].stops);
    expect(filled.paths[0].effort).toBe(backupLines(demo)[0].effort);
  });
  it("leaves text that isn't an answer alone, so the check still reports it", () => {
    expect(withServerLines("not json", demo)).toBe("not json");
    expect(withServerLines(JSON.stringify({ paths: "nope" }), demo)).toBe(JSON.stringify({ paths: "nope" }));
  });
  it("an unknown path id gets no lines (the id check still rejects it)", () => {
    const reply = JSON.stringify({ summary: "x", paths: [{ id: "prog-nope", longView: "x" }], tradeoff: "x", questions: [] });
    expect(JSON.parse(withServerLines(reply, demo)).paths[0]).toEqual({ id: "prog-nope", longView: "x" });
  });
});

describe("askAri with server lines", () => {
  it("an answer without stops and effort passes, and they come from the server", async () => {
    const r = await askAri(demo, "", client(ariReply(demo)));
    expect(r.source).toBe("ari");
    expect(r.answer.paths.map((p) => ({ stops: p.stops, effort: p.effort }))).toEqual(backupLines(demo));
  });
  it("a hidden path's stops say 'Not enough reports yet.' with no count", async () => {
    const r = await askAri(hidden, "", client(ariReply(hidden)));
    expect(r.source).toBe("ari");
    expect(r.answer.paths[0].stops).toBe("Not enough reports yet.");
  });
  it("a hidden count in Ari's own longView is still rejected", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const leak = JSON.parse(ariReply(hidden));
    leak.paths[0].longView = "Next Level Tech Fellowship: 1 of 2 got a job.";
    const r = await askAri(hidden, "", client(JSON.stringify(leak)));
    expect(r.source).toBe("backup");
  });
});

describe("schema and prompt (U33 part 2)", () => {
  it("Ari's schema asks only for id and longView per path", () => {
    const item = ARI_ANSWER_SCHEMA.properties.paths.items;
    expect(Object.keys(item.properties)).toEqual(["id", "longView"]);
    expect(item.required).toEqual(["id", "longView"]);
  });
  it("the prompt asks for a longView about this person, no pay recap, and a fallback for no answers", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/"longView": 1 or 2 short sentences on what that program means for this person/);
    expect(ARI_SYSTEM_PROMPT).toMatch(/No pay recap/);
    expect(ARI_SYSTEM_PROMPT).toMatch(/what kind of person should look closer at it and what to ask/);
    expect(ARI_SYSTEM_PROMPT).not.toMatch(/"stops": 1 sentence/);
  });
  it("the trade-off names a real upside and a real cost for each path it mentions, and never leans", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/one real upside and one real cost for each path it mentions/);
    expect(ARI_SYSTEM_PROMPT).toMatch(/never lean toward one/);
  });
});
