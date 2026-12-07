import { describe, expect, it } from "vitest";
import { ASK_OUTSIDE_CAP, OUTSIDE_ASK, OUTSIDE_LABEL, buildOutsideQuestion } from "@/lib/askOutside";
import { allowedDollars, allowedNumbers, dollarsIn, numbersIn, toAriInput, type AriInput } from "@/lib/ari/ariInput";
import { DEMO_IDS, HIDDEN_PAIR_IDS, TRIO_IDS, seedComparison, seedProjection } from "./ariFixtures";

// C5 "Ask another AI" (Lane C plan, Lance approved): the question is built on the server from the comparison only.
const demo = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS));
const trio = toAriInput(seedComparison(TRIO_IDS), seedProjection(TRIO_IDS));
const hidden = toAriInput(seedComparison(HIDDEN_PAIR_IDS), seedProjection(HIDDEN_PAIR_IDS));

// The same guard Ari's answers pass: every number must be in the input. "Year 1" / "Year 5" are labels, as for Ari.
function unknownNumbers(text: string, input: AriInput): number[] {
  const t = text.replace(/\bYear\s+[15]\b/g, "Year");
  const allowed = allowedNumbers(input);
  const dollars = allowedDollars(input);
  return [...numbersIn(t).filter((n) => !allowed.has(n)), ...dollarsIn(t).filter((n) => !dollars.has(n))];
}

describe("buildOutsideQuestion", () => {
  it("1. demo trio: label first, each program's facts, the projection, and the fixed ask last", () => {
    const q = buildOutsideQuestion(demo);
    expect(q.startsWith(OUTSIDE_LABEL)).toBe(true);
    expect(OUTSIDE_LABEL).toBe("Sample data, not real opportunities.");
    expect(q.trimEnd().endsWith(OUTSIDE_ASK)).toBe(true);
    expect(OUTSIDE_ASK).toBe("Explain the differences in plain words. Don't pick one for me. Say when quick cash might fit.");
    for (const p of demo.programs) {
      expect(q).toContain(p.name);
      expect(q).toContain(`- Pay: ${p.pay}`);
      expect(q).toContain(`- Length: ${p.duration}`);
      expect(q).toContain(`- Area: ${p.area}`);
    }
    expect(q).toContain("- Where it led: 2 of 11 got a job within 90 days of leaving");
    expect(q).toContain("today $3,802/month; over Year 1 $11,930; at Year 5 $523/month");
    // JOB paths: the projection says "if hired".
    expect(q).toMatch(/Overnight Resident Aide\n[\s\S]*?- Projected earnings if hired/);
  });

  it("2. every number passes the same allowedNumbers / allowedDollars guard Ari uses", () => {
    for (const input of [demo, trio, hidden]) {
      expect(unknownNumbers(buildOutsideQuestion(input), input)).toEqual([]);
    }
  });

  it("3. a hidden outcome says 'Not enough reports yet' and never shows its counts", () => {
    const q = buildOutsideQuestion(hidden);
    const block = q.slice(q.indexOf("Next Level Tech Fellowship"), q.indexOf("Gold Coast Solar Fellowship"));
    expect(block).toContain("- Where it led: Not enough reports yet");
    expect(block).not.toMatch(/\d+ of \d+/);
    expect(q).toContain("- Where it led: 8 of 10 got a job within 90 days of leaving");
  });

  it("4. no percent, no ids, no picking or ranking words", () => {
    for (const input of [demo, trio, hidden]) {
      const q = buildOutsideQuestion(input);
      expect(q).not.toMatch(/%|percent/i);
      expect(q).not.toMatch(/prog-/);
      for (const p of input.programs) expect(q).not.toContain(p.id);
      expect(q.replace(OUTSIDE_ASK, "")).not.toMatch(/\b(best|rank|recommend|winner|better|worse)\b/i);
    }
  });

  it("5. nothing personal: tap answers never change the question", () => {
    const withAnswers = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS), { money: "this_month", zeroPay: "no", hours: "20_30" });
    expect(buildOutsideQuestion(withAnswers)).toBe(buildOutsideQuestion(demo));
    expect(buildOutsideQuestion(withAnswers)).not.toMatch(/this month|without pay|hours a week/i);
  });

  it("6. deterministic: the same comparison gives the same text", () => {
    expect(buildOutsideQuestion(toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS)))).toBe(buildOutsideQuestion(demo));
  });

  it("7. without the projection there is no projected line, and the rest is unchanged", () => {
    const noProjection = buildOutsideQuestion(toAriInput(seedComparison(DEMO_IDS)));
    expect(noProjection).not.toContain("Projected earnings");
    expect(noProjection).toContain("- Where it led: 2 of 11 got a job within 90 days of leaving");
  });

  it("8. under the 4,000-character cap; a too-long one is cut at a whole line and still ends with the ask", () => {
    expect(ASK_OUTSIDE_CAP).toBe(4000);
    for (const input of [demo, trio, hidden]) expect(buildOutsideQuestion(input).length).toBeLessThanOrEqual(ASK_OUTSIDE_CAP);
    const long: AriInput = { ...demo, programs: demo.programs.map((p) => ({ ...p, area: "A very long area name. ".repeat(80) })) };
    const q = buildOutsideQuestion(long);
    expect(q.length).toBeLessThanOrEqual(ASK_OUTSIDE_CAP);
    expect(q.startsWith(OUTSIDE_LABEL)).toBe(true);
    expect(q.trimEnd().endsWith(OUTSIDE_ASK)).toBe(true);
    expect(q).toContain("(Shortened to fit.)");
  });
});
