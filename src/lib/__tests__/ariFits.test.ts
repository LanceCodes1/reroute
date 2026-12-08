// U33 cleanup: stricter only. "fits" (the whole word) is rejected in Ari's text; "doesn't fit" and "may not fit" stay.
import { describe, expect, it } from "vitest";
import { SEED_PROGRAMS } from "@/data/seedData";
import { toAriInput } from "@/lib/ari/ariInput";
import { checkAriAnswer } from "@/lib/ari/checkAriAnswer";
import { correctionNote } from "@/lib/ari/correctionNote";
import { fallbackAnswer } from "@/lib/ari/fallbackAnswer";
import { ARI_SYSTEM_PROMPT, buildUserMessage } from "@/lib/ari/prompt";
import { toProgramDetails } from "@/lib/ari/programDetails";
import { DEMO_IDS, seedComparison, seedProjection } from "./ariFixtures";

const demo = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS));
const withText = (field: "summary" | "tradeoff" | "longView" | "question", text: string) => {
  const a = fallbackAnswer(demo);
  if (field === "longView") a.paths[0].longView = text;
  else if (field === "question") a.questions[0] = text;
  else a[field] = text;
  return JSON.stringify(a);
};

describe("checkAriAnswer: 'fits'", () => {
  it.each([
    ["tradeoff", "Peer Support Specialist Scholarship fits what you said."],
    ["summary", "One path FITS your answers."],
    ["longView", "This fits a person who can wait."],
    ["question", "Which shift fits my curfew?"],
  ] as const)("rejects 'fits' in %s", (field, text) => {
    expect(checkAriAnswer(withText(field, text), demo)).toEqual({ ok: false, reason: "says_fits" });
  });

  it.each([
    "The overnight shifts may not fit a curfew.",
    "Ask whether the hours fit your week.",
    "If the schedule doesn't fit, ask about other shifts.",
  ])("allows %s", (text) => {
    expect(checkAriAnswer(withText("tradeoff", text), demo).ok).toBe(true);
  });

  it("the retry note says why, without quoting the answer", () => {
    const note = correctionNote("says_fits", withText("tradeoff", "ZEBRAFISH fits you."), demo);
    expect(note).toMatch(/Never say a path "fits"/);
    expect(note).toMatch(/what it gives and what it costs/);
    expect(note).not.toMatch(/ZEBRAFISH/);
  });
});

describe("prompt (U33 cleanup)", () => {
  it("aims longView at one sentence, two at most, and keeps the format line", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/Aim for one sentence; two at most/);
    expect(ARI_SYSTEM_PROMPT).toContain('"longView": at most 2 sentences');
  });
  it("upside then cost for each path, in the same neutral style, with no judgments", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/its upside, then its cost, in the same neutral style/);
    expect(ARI_SYSTEM_PROMPT).toMatch(/No judgments like "led few places"/);
  });
  it("never says a path is open to them or leads to a certification unless the facts say so", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/Never say a path is open to them/);
    expect(ARI_SYSTEM_PROMPT).toMatch(/leads to a certification or credential unless "credentialEarned" names it/);
  });
});

describe("credentialEarned goes to Ari as a fact", () => {
  it("peer support's credential is in the message; a program without one says 'not listed'", () => {
    const details = Object.fromEntries(DEMO_IDS.map((id) => [id, toProgramDetails(SEED_PROGRAMS.find((p) => p.id === id)!)]));
    const msg = JSON.parse(buildUserMessage(toAriInput(seedComparison(DEMO_IDS), null, null, details), null));
    expect(msg.comparison.programs[2]).toMatchObject({ credentialEarned: "Peer Support Specialist certification" });
    expect(msg.comparison.programs[1]).toMatchObject({ credentialEarned: "not listed" });
  });
});
