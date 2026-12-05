import { describe, it, expect } from "vitest";
import { ARI_SYSTEM_PROMPT, buildUserMessage } from "@/lib/ari/prompt";
import { toAriInput } from "@/lib/ari/ariInput";
import { DEMO_IDS, HIDDEN_PAIR_IDS, seedComparison, seedProjection } from "./ariFixtures";

describe("ARI_SYSTEM_PROMPT", () => {
  it("1. keeps the quick-cash rule: answers or note saying money soon → which path pays soonest, as a fact", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/answers or the situation note say they need money soon/);
    expect(ARI_SYSTEM_PROMPT).toMatch(/which path pays soonest/);
    expect(ARI_SYSTEM_PROMPT).toMatch(/as a fact, not a pick/);
  });
  it("2. tells Ari to say 'pays from Month 1' (never '$0') for a path with 0 months at $0", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/0 months at \$0, say "pays from Month 1" and never write "\$0" for it/);
  });
  it("3. a missing $0 count or first paid month reaches Ari as 'not enough info'; known ones stay as they are", () => {
    const hidden = JSON.parse(buildUserMessage(toAriInput(seedComparison(HIDDEN_PAIR_IDS), seedProjection(HIDDEN_PAIR_IDS)), null));
    expect(hidden.longView.paths[0]).toMatchObject({ zeroPayMonths: "not enough info", firstPaidMonth: "not enough info" });
    expect(hidden.longView.paths[1]).toMatchObject({ zeroPayMonths: 0, firstPaidMonth: "Month 1" });
    const demo = JSON.parse(buildUserMessage(toAriInput(seedComparison(DEMO_IDS), seedProjection(DEMO_IDS)), null));
    expect(demo.longView.paths[2]).toMatchObject({ zeroPayMonths: 6, firstPaidMonth: "Month 7" });
  });
  it("4. 'not enough info' means never 'pays from Month 1' or 'no $0 months' for that path", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/"not enough info"[^\n]*never write "pays from Month 1" or "no \$0 months"/);
  });
  it("5. never writes '$0' when repeating the person's answers", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/When you repeat their answers[^\n]*never write "\$0"/);
  });
  it("6. names the paths in any sentence with 'pays from Month 1' or 'no $0 months'", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/sentence that says "pays from Month 1" or "no \$0 months" must name the paths/);
  });
});
