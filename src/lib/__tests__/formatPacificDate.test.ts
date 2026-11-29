import { describe, it, expect } from "vitest";
import { formatPacificDate } from "@/lib/formatPacificDate";

describe("formatPacificDate", () => {
  it("D1. noon Pacific on Nov 1 is Nov 1", () => {
    expect(formatPacificDate(new Date("2026-11-01T20:00:00Z"), "day")).toBe("Nov 1, 2026");
  });

  it("D2. midnight UTC on Nov 1 is still Oct 31 in Pacific", () => {
    expect(formatPacificDate(new Date("2026-11-01T00:00:00Z"), "day")).toBe("Oct 31, 2026");
  });

  it("D3. Jan 1 UTC crosses into Dec 31 in Pacific", () => {
    expect(formatPacificDate(new Date("2027-01-01T05:00:00Z"), "day")).toBe("Dec 31, 2026");
  });

  it("D4. month style shows month and year", () => {
    expect(formatPacificDate(new Date("2026-07-17T00:00:00Z"), "month")).toBe("Jul 2026");
  });

  it("D5. an invalid Date throws", () => {
    expect(() => formatPacificDate(new Date("not a date"), "day")).toThrow(/invalid/i);
  });
});
