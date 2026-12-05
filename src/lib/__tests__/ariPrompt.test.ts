import { describe, it, expect } from "vitest";
import { ARI_SYSTEM_PROMPT } from "@/lib/ari/prompt";

describe("ARI_SYSTEM_PROMPT", () => {
  it("1. keeps the quick-cash rule: answers or note saying money soon → which path pays soonest, as a fact", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/answers or the situation note say they need money soon/);
    expect(ARI_SYSTEM_PROMPT).toMatch(/which path pays soonest/);
    expect(ARI_SYSTEM_PROMPT).toMatch(/as a fact, not a pick/);
  });
  it("2. tells Ari to say 'pays from Month 1' (never '$0') for a path with 0 months at $0", () => {
    expect(ARI_SYSTEM_PROMPT).toMatch(/0 months at \$0, say "pays from Month 1" and never write "\$0" for it/);
  });
});
