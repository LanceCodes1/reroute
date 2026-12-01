import { describe, it, expect } from "vitest";
import { formatSourceLine } from "@/lib/formatSourceLine";

// Helper keeps the argument order readable: self, navigator, org.
function counts(selfReported: number, navigatorVerified: number, orgConfirmed: number) {
  return { selfReported, navigatorVerified, orgConfirmed };
}

describe("formatSourceLine", () => {
  it("1. navigator and self, navigator first", () => {
    expect(formatSourceLine(counts(6, 4, 0))).toBe("4 navigator-verified · 6 self-reported");
  });

  it("2. navigator only", () => {
    expect(formatSourceLine(counts(0, 7, 0))).toBe("7 navigator-verified");
  });

  it("3. org-confirmed only", () => {
    expect(formatSourceLine(counts(0, 0, 8))).toBe("8 org-confirmed");
  });

  it("4. all three, ordered navigator, org, self", () => {
    expect(formatSourceLine(counts(1, 2, 3))).toBe(
      "2 navigator-verified · 3 org-confirmed · 1 self-reported",
    );
  });

  it("5. null shows a dash", () => {
    expect(formatSourceLine(null)).toBe("—");
  });

  it("6. all zeros shows a dash", () => {
    expect(formatSourceLine(counts(0, 0, 0))).toBe("—");
  });
});
