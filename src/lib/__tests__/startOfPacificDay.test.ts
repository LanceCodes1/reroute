import { describe, it, expect } from "vitest";
import { startOfPacificDay } from "@/lib/startOfPacificDay";

const iso = (d: Date) => d.toISOString();

describe("startOfPacificDay", () => {
  // Dec 2, 2026 is PST (UTC−8): Pacific midnight is 08:00Z.
  it("1. midday PT returns that day's Pacific midnight", () => {
    expect(iso(startOfPacificDay(new Date("2026-12-02T20:00:00Z")))).toBe("2026-12-02T08:00:00.000Z");
  });

  it("2. one millisecond before midnight PT stays on the earlier day", () => {
    expect(iso(startOfPacificDay(new Date("2026-12-03T07:59:59.999Z")))).toBe("2026-12-02T08:00:00.000Z");
  });

  it("3. exactly midnight PT is the start of the new day", () => {
    expect(iso(startOfPacificDay(new Date("2026-12-03T08:00:00.000Z")))).toBe("2026-12-03T08:00:00.000Z");
  });

  it("4. one second after midnight PT is the new day", () => {
    expect(iso(startOfPacificDay(new Date("2026-12-03T08:00:01Z")))).toBe("2026-12-03T08:00:00.000Z");
  });

  it("5. after UTC midnight but before PT midnight is still the previous Pacific day", () => {
    expect(iso(startOfPacificDay(new Date("2026-12-03T03:00:00Z")))).toBe("2026-12-02T08:00:00.000Z");
  });

  it("6. summer (PDT, UTC−7): Pacific midnight is 07:00Z", () => {
    expect(iso(startOfPacificDay(new Date("2026-07-15T18:00:00Z")))).toBe("2026-07-15T07:00:00.000Z");
  });

  it("7. DST start day (Mar 8, 2026): midnight was still PST, so 08:00Z, even after the 2 a.m. jump", () => {
    expect(iso(startOfPacificDay(new Date("2026-03-08T20:00:00Z")))).toBe("2026-03-08T08:00:00.000Z");
    expect(iso(startOfPacificDay(new Date("2026-03-09T06:59:59.999Z")))).toBe("2026-03-08T08:00:00.000Z");
    expect(iso(startOfPacificDay(new Date("2026-03-09T07:00:00Z")))).toBe("2026-03-09T07:00:00.000Z");
  });

  it("8. DST end day (Nov 1, 2026): midnight was still PDT, so 07:00Z, even after the 2 a.m. fallback", () => {
    expect(iso(startOfPacificDay(new Date("2026-11-01T07:00:00Z")))).toBe("2026-11-01T07:00:00.000Z");
    expect(iso(startOfPacificDay(new Date("2026-11-01T22:00:00Z")))).toBe("2026-11-01T07:00:00.000Z");
    expect(iso(startOfPacificDay(new Date("2026-11-02T07:59:59.999Z")))).toBe("2026-11-01T07:00:00.000Z");
    expect(iso(startOfPacificDay(new Date("2026-11-02T08:00:00Z")))).toBe("2026-11-02T08:00:00.000Z");
  });

  it("9. year boundary: New Year's Eve evening PT is still Dec 31", () => {
    expect(iso(startOfPacificDay(new Date("2027-01-01T05:00:00Z")))).toBe("2026-12-31T08:00:00.000Z");
  });

  it("10. an invalid Date throws", () => {
    expect(() => startOfPacificDay(new Date("nope"))).toThrow();
  });
});
