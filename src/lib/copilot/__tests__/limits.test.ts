import { describe, expect, it } from "vitest";
import { COPILOT_DAILY_CAP, COPILOT_GLOBAL_DAILY_CAP, COPILOT_PER_MINUTE, copilotDailyCheck, createLimiter } from "../limits";

const t0 = new Date("2026-12-10T20:00:00Z");
const at = (s: number) => new Date(t0.getTime() + s * 1000);

describe("caps", () => {
  it("fixed numbers: 30 a day, 8 a minute", () => {
    expect(COPILOT_DAILY_CAP).toBe(30);
    expect(COPILOT_PER_MINUTE).toBe(8);
    expect(COPILOT_GLOBAL_DAILY_CAP).toBeGreaterThan(COPILOT_DAILY_CAP);
  });
  it("per-minute: the 9th request in a minute is refused, and a minute later it clears", () => {
    const l = createLimiter({ perMinute: 8, globalPerDay: 1000 });
    for (let i = 0; i < 8; i++) expect(l.check("u1", at(i))).toBe("ok");
    expect(l.check("u1", at(9))).toBe("minute");
    expect(l.check("u2", at(9))).toBe("ok"); // another person is unaffected
    expect(l.check("u1", at(70))).toBe("ok");
  });
  it("global ceiling: once the day's total is used up, everyone is refused", () => {
    const l = createLimiter({ perMinute: 100, globalPerDay: 3 });
    expect(l.check("a", at(0))).toBe("ok");
    expect(l.check("b", at(1))).toBe("ok");
    expect(l.check("c", at(2))).toBe("ok");
    expect(l.check("d", at(3))).toBe("global");
  });
  it("a refused request does not use up the person's minute", () => {
    const l = createLimiter({ perMinute: 1, globalPerDay: 1000 });
    expect(l.check("u", at(0))).toBe("ok");
    for (let i = 1; i < 5; i++) expect(l.check("u", at(i))).toBe("minute");
    expect(l.check("u", at(61))).toBe("ok");
  });
});

describe("copilotDailyCheck", () => {
  const day = "2026-12-10T08:00:00.000Z"; // Pacific midnight for 2026-12-10
  it("starts at 0 for a new person or a new day", () => {
    expect(copilotDailyCheck(null, t0)).toEqual({ allowed: true, next: { day, count: 1 } });
    expect(copilotDailyCheck({ copilot: { day: "2026-12-09T08:00:00.000Z", count: 30 } }, t0).allowed).toBe(true);
  });
  it("counts up and stops at 30", () => {
    expect(copilotDailyCheck({ copilot: { day, count: 29 } }, t0)).toEqual({ allowed: true, next: { day, count: 30 } });
    expect(copilotDailyCheck({ copilot: { day, count: 30 } }, t0).allowed).toBe(false);
  });
  it("garbled data starts at 0 and never touches other keys' meaning", () => {
    expect(copilotDailyCheck({ copilot: { day, count: "9" } }, t0).next.count).toBe(1);
    expect(copilotDailyCheck({ flyerDrop: { day, count: 99 } }, t0).allowed).toBe(true);
  });
});
