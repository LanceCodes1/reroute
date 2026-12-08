// U33b: Ari quotes a digit-free program rule word for word and never restates it; a rule with digits is named by topic.
import { describe, expect, it } from "vitest";
import { SEED_PROGRAMS } from "@/data/seedData";
import { toAriInput } from "@/lib/ari/ariInput";
import { checkAriAnswer } from "@/lib/ari/checkAriAnswer";
import { fallbackAnswer } from "@/lib/ari/fallbackAnswer";
import { ARI_SYSTEM_PROMPT } from "@/lib/ari/prompt";
import { toProgramDetails } from "@/lib/ari/programDetails";
import { DEMO_IDS, seedComparison, seedProjection } from "./ariFixtures";

const details = Object.fromEntries(DEMO_IDS.map((id) => [id, toProgramDetails(SEED_PROGRAMS.find((p) => p.id === id)!)]));
const demo = toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS), null, details);
const CASHOUT_RULE = "Two missed shifts in a week ends the placement.";

const withText = (field: "summary" | "tradeoff" | "longView" | "question", text: string) => {
  const a = fallbackAnswer(demo);
  if (field === "longView") a.paths[0].longView = text;
  else if (field === "question") a.questions[0] = text;
  else a[field] = text;
  return JSON.stringify(a);
};

describe("checkAriAnswer accepts CashOut Crew's rule quoted word for word (no check loosened)", () => {
  it("the seed rule is the text Ari receives", () => {
    expect(details["prog-cashout-crew"].rules).toBe(CASHOUT_RULE);
  });
  it.each([
    ["summary", `CashOut Crew's rule: "${CASHOUT_RULE}"`],
    ["tradeoff", `CashOut Crew pays from Month 1, but its rule says: "${CASHOUT_RULE}"`],
    ["longView", `CashOut Crew has a rule: "${CASHOUT_RULE}"`],
    ["question", `CashOut Crew says "${CASHOUT_RULE}" Who do I call if I'm sick?`],
  ] as const)("passes in %s", (field, text) => {
    expect(checkAriAnswer(withText(field, text), demo)).toEqual(expect.objectContaining({ ok: true }));
  });
  it("copying the night aide's rule with its digits is still rejected", () => {
    const night = details["prog-night-aide"].rules!;
    expect(night).toMatch(/\d/);
    expect(checkAriAnswer(withText("tradeoff", `Night Aide's rule: "${night}"`), demo)).toEqual({ ok: false, reason: "unknown_number" });
  });
});

describe("prompt (U33b): rules are quoted, never restated", () => {
  it("a digit-free rule is quoted word for word and never restated", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/If you mention a program's rule and it has no digits, quote it word for word[^\n]*never restate it/);
  });
  it("a rule with digits: name the topic and tell them to ask the program", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/If the rule has digits, name its topic[^\n]*ask the program/);
  });
});
