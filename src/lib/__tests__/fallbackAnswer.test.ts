import { describe, it, expect } from "vitest";
import { SEED_PROGRAMS } from "@/data/seedData";
import { toAriInput } from "@/lib/ari/ariInput";
import { checkAriAnswer } from "@/lib/ari/checkAriAnswer";
import { fallbackAnswer } from "@/lib/ari/fallbackAnswer";
import type { TapAnswers } from "@/lib/ari/tapAnswers";
import { DEMO_IDS, HIDDEN_PAIR_IDS, TRIO_IDS, seedComparison, seedProjection } from "./ariFixtures";

// Reshaped Dec 4, 2026 (Lance OK) for the new answer shape. Tests 1–6 keep their cases and strings: the old
// program "takeaway" is now each path's "longView"; with no projection, stops/effort/tradeoff are fixed lines.
const NO_STOPS = "Not enough info on where people stopped.";
const NO_LONG_VIEW = "The long view isn't available right now, so compare the pay and where it led above.";
const plain = (ids: string[]) => toAriInput(seedComparison(ids));

const QUESTIONS = [
  "What does a typical week look like, and when does the first payment arrive?",
  "What help do you give with finding a job after the program ends?",
  "Are there any requirements or costs to get in?",
];

describe("fallbackAnswer", () => {
  it("1. gives the demo trio exact template strings", () => {
    expect(fallbackAnswer(plain(TRIO_IDS))).toEqual({
      summary:
        "This is a plain readout of the numbers above for CashOut Crew, Gold Coast Solar Fellowship, and Big Rig Academy. Ari is unavailable right now, so nothing here is a pick.",
      paths: [
        {
          id: "prog-cashout-crew",
          longView: "CashOut Crew: $22–$28/hr (conditions apply); 2 of 11 got a job within 90 days of leaving.",
          stops: NO_STOPS,
          effort: "Length: 8 weeks.",
        },
        {
          id: "prog-gold-coast-solar",
          longView: "Gold Coast Solar Fellowship: $25/hr; 8 of 10 got a job within 90 days of leaving.",
          stops: NO_STOPS,
          effort: "Length: 12 weeks.",
        },
        {
          id: "prog-big-rig-academy",
          longView:
            "Big Rig Academy: No cash — Class A CDL training ($6,000 value), DOT physical; 6 of 7 got a job within 90 days of leaving.",
          stops: NO_STOPS,
          effort: "Length: 6 weeks.",
        },
      ],
      tradeoff: NO_LONG_VIEW,
      questions: QUESTIONS,
    });
  });

  it("2. says 'Not enough reports yet' for a hidden program and joins two names with 'and'", () => {
    const answer = fallbackAnswer(plain(HIDDEN_PAIR_IDS));
    expect(answer.summary).toBe(
      "This is a plain readout of the numbers above for Next Level Tech Fellowship and Gold Coast Solar Fellowship. Ari is unavailable right now, so nothing here is a pick.",
    );
    expect(answer.paths[0].id).toBe("prog-next-level-tech");
    expect(answer.paths[0].longView).toMatch(/^Next Level Tech Fellowship: .+; Not enough reports yet\.$/);
    expect(answer.paths[0].longView).not.toMatch(/\d+ of \d+/);
    expect(answer.paths[1].longView).toBe(
      "Gold Coast Solar Fellowship: $25/hr; 8 of 10 got a job within 90 days of leaving.",
    );
  });

  it.each([
    ["the trio", TRIO_IDS],
    ["the hidden pair", HIDDEN_PAIR_IDS],
  ])("3. passes checkAriAnswer for %s", (_label, ids) => {
    const input = plain(ids);
    const answer = fallbackAnswer(input);
    expect(checkAriAnswer(JSON.stringify(answer), input)).toEqual({ ok: true, answer });
  });

  it("4. passes checkAriAnswer for every seed program (paired with the next one)", () => {
    const ids = SEED_PROGRAMS.map((p) => p.id);
    for (let i = 0; i < ids.length; i++) {
      const input = plain([ids[i], ids[(i + 1) % ids.length]]);
      const answer = fallbackAnswer(input);
      expect(checkAriAnswer(JSON.stringify(answer), input), ids[i]).toEqual({ ok: true, answer });
    }
  });

  it("5. quick kind: same facts, summary without 'Ari is unavailable'", () => {
    const input = plain(TRIO_IDS);
    const quick = fallbackAnswer(input, "quick");
    const backup = fallbackAnswer(input);
    expect(quick.summary).toBe(
      "This is a plain readout of the numbers above for CashOut Crew, Gold Coast Solar Fellowship, and Big Rig Academy. Nothing here is a pick.",
    );
    expect(quick.summary).not.toMatch(/unavailable/i);
    expect(quick.paths).toEqual(backup.paths);
    expect(quick.tradeoff).toEqual(backup.tradeoff);
    expect(quick.questions).toEqual(backup.questions);
  });

  it.each([
    ["the trio", TRIO_IDS],
    ["the hidden pair", HIDDEN_PAIR_IDS],
  ])("6. quick kind passes checkAriAnswer for %s", (_label, ids) => {
    const input = plain(ids);
    const answer = fallbackAnswer(input, "quick");
    expect(checkAriAnswer(JSON.stringify(answer), input)).toEqual({ ok: true, answer });
  });
});

// ── Long view (new) ──────────────────────────────────────────────────────────────────────────────────
const demo = (answers: TapAnswers | null) => toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS), answers);
const NOT_SURE: TapAnswers = { money: "not_sure", zeroPay: "not_sure", hours: "not_sure" };

describe("fallbackAnswer: long view", () => {
  it("7. each path restates today, Year 1 and Year 5, its stops, and effort; JOB paths say if hired", () => {
    const a = fallbackAnswer(demo(NOT_SURE));
    expect(a.paths[0]).toEqual({
      id: "prog-cashout-crew",
      longView:
        "CashOut Crew: $22–$28/hr (conditions apply); 2 of 11 got a job within 90 days of leaving. Today: $3,802/month · Over Year 1: $11,930 · At Year 5: $523/month.",
      stops: "3 of 11 left early, Month 1; 1 of 11 left early, Month 2; 5 of 11 had no job yet, Month 5; 1 of 11 had a job end, Month 5.",
      effort: "Effort: 35 hrs/week · 8 weeks · Heavy.",
    });
    expect(a.paths[1].longView).toMatch(/Today: \$3,476\/month · Over Year 1: \$41,714 · At Year 5: \$3,763\/month \(if hired\)\.$/);
    expect(a.paths[1].effort).toBe("Effort (if hired): 40 hrs/week · Ongoing · Heavy.");
  });

  it("8. needs money now → the summary-row 'Most today' line, worded exactly", () => {
    expect(fallbackAnswer(demo({ money: "this_month", zeroPay: "not_sure", hours: "not_sure" })).tradeoff).toBe(
      "You said you need money coming in this month — Most today: CashOut Crew, $3,802/month.",
    );
    expect(fallbackAnswer(demo({ money: "not_sure", zeroPay: "no", hours: "not_sure" })).tradeoff).toBe(
      "You said you could not go months without pay — Most today: CashOut Crew, $3,802/month.",
    );
  });

  it("9. can wait → the summary-row 'Most at Year 5' line", () => {
    expect(fallbackAnswer(demo({ money: "can_wait", zeroPay: "not_sure", hours: "not_sure" })).tradeoff).toBe(
      "You said money can wait a bit — Most at Year 5: Peer Support Specialist Scholarship, $4,806/month.",
    );
    expect(fallbackAnswer(demo({ money: "not_sure", zeroPay: "yes", hours: "not_sure" })).tradeoff).toBe(
      "You said you could go a few months without pay — Most at Year 5: Peer Support Specialist Scholarship, $4,806/month.",
    );
  });

  it("10. both (needs money now, could go months without pay): both lines", () => {
    expect(fallbackAnswer(demo({ money: "this_month", zeroPay: "yes", hours: "not_sure" })).tradeoff).toBe(
      "You said you need money coming in this month — Most today: CashOut Crew, $3,802/month. You said you could go a few months without pay — Most at Year 5: Peer Support Specialist Scholarship, $4,806/month.",
    );
  });

  it("11. no answers that point either way: all three summary-row lines", () => {
    expect(fallbackAnswer(demo(NOT_SURE)).tradeoff).toBe(
      "Most today: CashOut Crew, $3,802/month; Most over Year 1: Overnight Resident Aide (if hired), $41,714; Most at Year 5: Peer Support Specialist Scholarship, $4,806/month.",
    );
  });

  it("12. never says 'pays most', never picks", () => {
    for (const money of ["this_month", "can_wait", "not_sure"] as const)
      for (const zeroPay of ["yes", "short", "no", "not_sure"] as const) {
        const text = JSON.stringify(fallbackAnswer(demo({ money, zeroPay, hours: "not_sure" })));
        expect(text).not.toMatch(/pays most|best|recommend|better|pick (this|that|it|one)/i);
      }
  });

  it("13. a hidden path keeps its pay but says Not enough reports yet for stops, with no X of Y", () => {
    const a = fallbackAnswer(toAriInput(seedComparison(HIDDEN_PAIR_IDS), seedProjection(HIDDEN_PAIR_IDS), NOT_SURE));
    expect(a.paths[0].stops).toBe("Not enough reports yet.");
    expect(`${a.paths[0].longView} ${a.paths[0].stops}`).not.toMatch(/\d+ of \d+/);
  });

  it("14. passes checkAriAnswer for every seed pair, every answer combination, both kinds", () => {
    const ids = SEED_PROGRAMS.map((p) => p.id);
    for (let i = 0; i < ids.length; i++) {
      const pair = [ids[i], ids[(i + 1) % ids.length]];
      for (const money of ["this_month", "can_wait", "not_sure"] as const)
        for (const zeroPay of ["yes", "short", "no", "not_sure"] as const)
          for (const hours of ["under_20", "20_30", "30_plus", "not_sure"] as const)
            for (const kind of ["backup", "quick"] as const) {
              const input = toAriInput(seedComparison(pair), seedProjection(pair), { money, zeroPay, hours });
              const answer = fallbackAnswer(input, kind);
              const check = checkAriAnswer(JSON.stringify(answer), input);
              expect(check.ok, `${pair.join("+")} ${money}/${zeroPay}/${hours} ${kind}: ${JSON.stringify(check)}`).toBe(true);
            }
    }
  });
});
