import { describe, expect, it } from "vitest";
import { payDisplay } from "@/lib/payDisplay";

// Display only: formatPay owns the text and the numbers. payDisplay splits the conditions note off and picks a size step.
describe("payDisplay", () => {
  it("never changes the words: figure and note put back together equal the text", () => {
    for (const text of [
      "$22/hr",
      "$22–$28/hr (conditions apply)",
      "$750/week (conditions may apply)",
      "No cash — Class A CDL training ($6,000 value), DOT physical",
      "Not specified",
      "$600/week + transit pass (conditions may apply)",
    ]) {
      const d = payDisplay(text);
      expect([d.figure, d.note].filter(Boolean).join(" "), text).toBe(text);
    }
  });

  it("splits the trailing conditions note off, and only that", () => {
    expect(payDisplay("$22–$28/hr (conditions apply)")).toMatchObject({ figure: "$22–$28/hr", note: "(conditions apply)" });
    expect(payDisplay("$750/week (conditions may apply)")).toMatchObject({ figure: "$750/week", note: "(conditions may apply)" });
    expect(payDisplay("$22/hr").note).toBeNull();
    expect(payDisplay("No cash — Class A CDL training ($6,000 value), DOT physical").note).toBeNull(); // a parenthesis that is not a conditions note stays
  });

  it("keeps units and extras in the figure", () => {
    expect(payDisplay("$1,200 every 2 weeks + lunch (conditions apply)").figure).toBe("$1,200 every 2 weeks + lunch");
    expect(payDisplay("$3,000 total, paid in 3 milestones").figure).toBe("$3,000 total, paid in 3 milestones");
  });

  it("short figures get the biggest step, longer ones step down, so a long non-cash line does not shout", () => {
    expect(payDisplay("$22/hr").size).toBe("large");
    expect(payDisplay("$4,000–$5,000 total").size).toBe("large");
    expect(payDisplay("$3,000 total, paid in 3 milestones").size).toBe("medium");
    expect(payDisplay("No cash — Class A CDL training ($6,000 value), DOT physical").size).toBe("small");
  });

  it("the size comes from the figure, not the conditions note", () => {
    expect(payDisplay("$22–$28/hr (conditions apply)").size).toBe("large");
  });

  it("a blank or missing text reads 'Not specified', never empty", () => {
    expect(payDisplay("").figure).toBe("Not specified");
    expect(payDisplay("   ").figure).toBe("Not specified");
  });
});
