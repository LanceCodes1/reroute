import { describe, it, expect } from "vitest";
import { SEED_PROGRAMS } from "@/data/seedData";
import { checkAriAnswer } from "@/lib/ari/checkAriAnswer";
import { fallbackAnswer } from "@/lib/ari/fallbackAnswer";
import { HIDDEN_PAIR_IDS, TRIO_IDS, seedComparison } from "./ariFixtures";

const QUESTIONS = [
  "What does a typical week look like, and when does the first payment arrive?",
  "What help do you give with finding a job after the program ends?",
  "Are there any requirements or costs to get in?",
];

describe("fallbackAnswer", () => {
  it("1. gives the demo trio exact template strings", () => {
    expect(fallbackAnswer(seedComparison(TRIO_IDS))).toEqual({
      summary:
        "This is a plain readout of the numbers above for CashOut Crew, Gold Coast Solar Fellowship, and Big Rig Academy. Ari is unavailable right now, so nothing here is a pick.",
      programs: [
        {
          id: "prog-cashout-crew",
          takeaway: "CashOut Crew: $22–$28/hr (conditions apply); 2 of 11 got a job within 90 days of leaving.",
        },
        {
          id: "prog-gold-coast-solar",
          takeaway: "Gold Coast Solar Fellowship: $25/hr; 8 of 10 got a job within 90 days of leaving.",
        },
        {
          id: "prog-big-rig-academy",
          takeaway:
            "Big Rig Academy: No cash — Class A CDL training ($6,000 value), DOT physical; 6 of 7 got a job within 90 days of leaving.",
        },
      ],
      questions: QUESTIONS,
    });
  });

  it("2. says 'Not enough reports yet' for a hidden program and joins two names with 'and'", () => {
    const answer = fallbackAnswer(seedComparison(HIDDEN_PAIR_IDS));
    expect(answer.summary).toBe(
      "This is a plain readout of the numbers above for Next Level Tech Fellowship and Gold Coast Solar Fellowship. Ari is unavailable right now, so nothing here is a pick.",
    );
    expect(answer.programs[0].id).toBe("prog-next-level-tech");
    expect(answer.programs[0].takeaway).toMatch(/^Next Level Tech Fellowship: .+; Not enough reports yet\.$/);
    expect(answer.programs[0].takeaway).not.toMatch(/\d+ of \d+/);
    expect(answer.programs[1].takeaway).toBe(
      "Gold Coast Solar Fellowship: $25/hr; 8 of 10 got a job within 90 days of leaving.",
    );
  });

  it.each([
    ["the trio", TRIO_IDS],
    ["the hidden pair", HIDDEN_PAIR_IDS],
  ])("3. passes checkAriAnswer for %s", (_label, ids) => {
    const comparison = seedComparison(ids);
    const answer = fallbackAnswer(comparison);
    expect(checkAriAnswer(JSON.stringify(answer), comparison)).toEqual({ ok: true, answer });
  });

  it("4. passes checkAriAnswer for every seed program (paired with the next one)", () => {
    const ids = SEED_PROGRAMS.map((p) => p.id);
    for (let i = 0; i < ids.length; i++) {
      const comparison = seedComparison([ids[i], ids[(i + 1) % ids.length]]);
      const answer = fallbackAnswer(comparison);
      expect(checkAriAnswer(JSON.stringify(answer), comparison), ids[i]).toEqual({ ok: true, answer });
    }
  });

  it("5. quick kind: same facts, summary without 'Ari is unavailable'", () => {
    const comparison = seedComparison(TRIO_IDS);
    const quick = fallbackAnswer(comparison, "quick");
    const backup = fallbackAnswer(comparison);
    expect(quick.summary).toBe(
      "This is a plain readout of the numbers above for CashOut Crew, Gold Coast Solar Fellowship, and Big Rig Academy. Nothing here is a pick.",
    );
    expect(quick.summary).not.toMatch(/unavailable/i);
    expect(quick.programs).toEqual(backup.programs);
    expect(quick.questions).toEqual(backup.questions);
  });

  it.each([
    ["the trio", TRIO_IDS],
    ["the hidden pair", HIDDEN_PAIR_IDS],
  ])("6. quick kind passes checkAriAnswer for %s", (_label, ids) => {
    const comparison = seedComparison(ids);
    const answer = fallbackAnswer(comparison, "quick");
    expect(checkAriAnswer(JSON.stringify(answer), comparison)).toEqual({ ok: true, answer });
  });
});
