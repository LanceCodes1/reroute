// U33c: code owns the rules. Ari never receives a program's rule; the server passes it on word for word.
import { describe, expect, it } from "vitest";
import { SEED_PROGRAMS } from "@/data/seedData";
import { toAriInput } from "@/lib/ari/ariInput";
import { ARI_SYSTEM_PROMPT, buildUserMessage } from "@/lib/ari/prompt";
import { toProgramDetails } from "@/lib/ari/programDetails";
import { ruleLines } from "@/lib/ari/ruleLines";
import { DEMO_IDS, seedComparison, seedProjection } from "./ariFixtures";

const details = Object.fromEntries(DEMO_IDS.map((id) => [id, toProgramDetails(SEED_PROGRAMS.find((p) => p.id === id)!)]));
const demo = () => toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS), null, details);

describe("ruleLines", () => {
  it("each program's rule, word for word, in comparison order", () => {
    expect(ruleLines(demo())).toEqual({
      "prog-cashout-crew": "Two missed shifts in a week ends the placement.",
      "prog-night-aide": "5 overnight shifts a week, 10 p.m. to 6 a.m.",
      "prog-peer-support": "Intern hours must be finished before the exam.",
    });
  });
  it("no rule (or no details), no line", () => {
    const input = demo();
    input.programs[1].details = { ...input.programs[1].details!, rules: null };
    input.programs[2].details = null;
    expect(ruleLines(input)).toEqual({ "prog-cashout-crew": "Two missed shifts in a week ends the placement." });
  });
});

describe("Ari's message has no rules", () => {
  it("no program carries a rules field, and no rule text appears anywhere", () => {
    const raw = buildUserMessage(demo(), "I have a curfew.");
    const msg = JSON.parse(raw);
    for (const p of msg.comparison.programs) expect(p).not.toHaveProperty("rules");
    expect(raw).not.toContain("Two missed shifts");
    expect(raw).not.toContain("10 p.m. to 6 a.m.");
    expect(raw).not.toContain("Intern hours must be finished");
  });
  it("the other details still go to Ari", () => {
    const msg = JSON.parse(buildUserMessage(demo(), null));
    expect(msg.comparison.programs[1]).toMatchObject({ requirements: ["Nights and weekends", "Background check", "TB test"], format: "In person" });
    expect(msg.comparison.programs[1].whatYouDo).toContain("Overnight check-ins with residents");
  });
  it("the prompt no longer names the rules field or 'a rule' as a fact to use", () => {
    expect(ARI_SYSTEM_PROMPT).not.toContain('"rules"');
    expect(ARI_SYSTEM_PROMPT).not.toMatch(/a requirement, a rule,/);
  });
});
