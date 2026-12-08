// U33: Ari connects to the person, uses the visible job counts, never chooses, and turns unknowns into questions.
import { describe, expect, it } from "vitest";
import { toAriInput } from "@/lib/ari/ariInput";
import { ARI_SYSTEM_PROMPT, buildUserMessage } from "@/lib/ari/prompt";
import { DEMO_IDS, HIDDEN_PAIR_IDS, seedComparison } from "./ariFixtures";

describe("ARI_SYSTEM_PROMPT (U33)", () => {
  it("the summary and trade-off must connect to the person's taps or note", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/summary and the tradeoff must each connect to what they tapped or wrote in the situation note/);
  });
  it("uses the visible job counts word for word where they matter, never for a hidden program", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/"whereItLed"/);
    expect(ARI_SYSTEM_PROMPT).toMatch(/word for word/);
    expect(ARI_SYSTEM_PROMPT).toMatch(/whereItLed is "Not enough reports yet"/);
  });
  it("never chooses for them or says a path fits, and no rule tells Ari to say what fits", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/Never choose for them\. Never say a path "fits"/);
    expect(ARI_SYSTEM_PROMPT).not.toMatch(/[Ss]ay what fits/);
    expect(ARI_SYSTEM_PROMPT).not.toMatch(/what fits their answers/);
  });
  it("never guesses a fact; an unknown becomes a question", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/Never guess a fact you weren't given[^\n]*Turn it into one of the questions/);
  });
  it("asks for short, plain sentences", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/Short, plain sentences/);
  });
  it("leaves the answer format (fields and sentence limits) as it was", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/"summary": at most 2 sentences/);
    expect(ARI_SYSTEM_PROMPT).toMatch(/"longView": at most 2 sentences/);
    // U33 part 2 (Lance OK): Ari no longer writes stops or effort, so they're no longer in the format.
    expect(ARI_SYSTEM_PROMPT).not.toMatch(/"stops": 1 sentence/);
    expect(ARI_SYSTEM_PROMPT).toMatch(/"tradeoff": at most 3 sentences/);
    expect(ARI_SYSTEM_PROMPT).toMatch(/"questions": 2 or 3 questions/);
  });
});

describe("ARI_SYSTEM_PROMPT (U33 round 3: fewer retries, plainer counts)", () => {
  it("aims the tradeoff at 2 sentences and says the limit is 3", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/tradeoff usually needs only 2 sentences; never more than 3/);
  });
  it("a sentence with a dollar amount names only that amount's own path", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/sentence with a dollar amount names only the path that amount belongs to/);
  });
  it("writes a count as 'At <program>, X of Y got a job…' and never 'its line' or 'the record says'", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/"At CashOut Crew, 2 of 11 got a job within 90 days of leaving"/);
    expect(ARI_SYSTEM_PROMPT).toMatch(/never "its line", "reads" or "the record says"/);
  });
});

describe("buildUserMessage (U33): each program carries its visible outcome line", () => {
  it("demo trio: whereItLed is the same text the cards show", () => {
    const msg = JSON.parse(buildUserMessage(toAriInput(seedComparison(DEMO_IDS)), null));
    expect(msg.comparison.programs[0]).toMatchObject({
      id: "prog-cashout-crew",
      whereItLed: "2 of 11 got a job within 90 days of leaving",
    });
  });
  it("a hidden program says 'Not enough reports yet' and carries no count", () => {
    const msg = JSON.parse(buildUserMessage(toAriInput(seedComparison(HIDDEN_PAIR_IDS)), null));
    expect(msg.comparison.programs[0]).toMatchObject({ id: "prog-next-level-tech", whereItLed: "Not enough reports yet", outcome: null });
  });
});
