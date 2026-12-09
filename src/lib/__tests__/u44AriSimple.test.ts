import { describe, expect, it } from "vitest";
import {
  OUTSIDE_ASK,
  OUTSIDE_CHOICES,
  OUTSIDE_LABEL,
  OUTSIDE_LEAVES_LINE,
  buildOutsideQuestion,
  outsideHref,
} from "@/lib/askOutside";
import { allowedDollars, allowedNumbers, dollarsIn, numbersIn, toAriInput, type AriInput } from "@/lib/ari/ariInput";
import { ARI_INTRO_LINE } from "@/lib/ariPage";
import { EFFORT_KEY } from "@/lib/pathChart/effortText";
import { EFFORT_HEAVY_FROM, EFFORT_MEDIUM_FROM, effortLevel } from "@/lib/projection/projectPath";
import { DEMO_IDS, HIDDEN_PAIR_IDS, TRIO_IDS, seedComparison, seedProjection } from "./ariFixtures";

const demo = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS));
const trio = toAriInput(seedComparison(TRIO_IDS), seedProjection(TRIO_IDS));
const hidden = toAriInput(seedComparison(HIDDEN_PAIR_IDS), seedProjection(HIDDEN_PAIR_IDS));

function unknownNumbers(text: string, input: AriInput): number[] {
  const t = text.replace(/\bYear\s+[15]\b/g, "Year");
  const allowed = allowedNumbers(input);
  const dollars = allowedDollars(input);
  return [...numbersIn(t).filter((n) => !allowed.has(n)), ...dollarsIn(t).filter((n) => !dollars.has(n))];
}

// U44: Ari made simple. Lance's words are pinned here.
describe("Ask Ari page intro", () => {
  it("is Lance's one line", () => {
    expect(ARI_INTRO_LINE).toBe("Ari is Reroute's AI guide. Tell it your situation, and it explains the trade-offs in plain words. You decide.");
  });
});

describe("Ask another AI: three choices", () => {
  it("are the three, in order, the first being today's question", () => {
    expect(OUTSIDE_CHOICES.map((c) => c.label)).toEqual([
      "Explain the differences",
      "What should I ask each program?",
      "What would my first 90 days look like?",
    ]);
    expect(OUTSIDE_CHOICES[0].ask).toBe(OUTSIDE_ASK);
    expect(buildOutsideQuestion(demo, OUTSIDE_CHOICES[0].key)).toBe(buildOutsideQuestion(demo)); // the default is unchanged
  });

  it("each uses the same server-built facts and sample label, and ends with its ask, which says Don't pick one for me", () => {
    const facts = (q: string, ask: string) => q.replace(ask, "");
    const base = facts(buildOutsideQuestion(demo), OUTSIDE_ASK);
    for (const c of OUTSIDE_CHOICES) {
      const q = buildOutsideQuestion(demo, c.key);
      expect(q.startsWith(OUTSIDE_LABEL)).toBe(true);
      expect(q.trimEnd().endsWith(c.ask)).toBe(true);
      expect(c.ask).toContain("Don't pick one for me.");
      expect(facts(q, c.ask)).toBe(base);
    }
  });

  it("the first 90 days question says to use only the facts given", () => {
    expect(OUTSIDE_CHOICES[2].ask).toMatch(/Use only the facts given/);
  });

  it("every number in the facts passes Ari's guard, for every choice and comparison", () => {
    for (const input of [demo, trio, hidden]) {
      for (const c of OUTSIDE_CHOICES) {
        expect(unknownNumbers(buildOutsideQuestion(input, c.key).replace(c.ask, ""), input)).toEqual([]);
      }
    }
  });

  it("nothing personal: tap answers never change any choice's question", () => {
    const withAnswers = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS), { money: "this_month", zeroPay: "no", hours: "20_30" });
    for (const c of OUTSIDE_CHOICES) expect(buildOutsideQuestion(withAnswers, c.key)).toBe(buildOutsideQuestion(demo, c.key));
  });

  it("no ranking words in the asks", () => {
    for (const c of OUTSIDE_CHOICES) expect(c.ask.replace("Don't pick one for me.", "")).not.toMatch(/\b(best|rank|recommend|winner|better|worse)\b/i);
  });
});

describe("Ask another AI: links", () => {
  it("open claude.ai/new?q= and chatgpt.com/?q= with the question encoded", () => {
    const q = "Sample data, not real opportunities.\n\nPay: $22–$28/hr & more?";
    expect(outsideHref("claude", q)).toBe(`https://claude.ai/new?q=${encodeURIComponent(q)}`);
    expect(outsideHref("chatgpt", q)).toBe(`https://chatgpt.com/?q=${encodeURIComponent(q)}`);
  });
  it("say it leaves Reroute (Lance's words)", () => {
    expect(OUTSIDE_LEAVES_LINE).toBe("This leaves Reroute and opens your own account. Your question will be typed in; just press send.");
  });
});

describe("Path Builder effort key", () => {
  it("matches the code's cutoffs exactly", () => {
    expect(EFFORT_MEDIUM_FROM).toBe(20);
    expect(EFFORT_HEAVY_FROM).toBe(35);
    expect(effortLevel(19.9)).toBe("Light");
    expect(effortLevel(20)).toBe("Medium");
    expect(effortLevel(34.9)).toBe("Medium");
    expect(effortLevel(35)).toBe("Heavy");
    expect(effortLevel(null)).toBeNull();
  });
  it("explains the words, including programs under a week", () => {
    expect(EFFORT_KEY).toBe(
      "Time it takes: Light is under 20 hours a week, Medium is 20 to under 35, Heavy is 35 or more. For a program shorter than a week, its total hours decide the level.",
    );
  });
});
