import { describe, expect, it } from "vitest";
import { toCopilotProgram } from "../programList";

describe("toCopilotProgram", () => {
  it("keeps the id and name and adds only a yes/no flag, never days or amounts", () => {
    const row = { id: "p1", name: "CashOut Crew", status: "active", pathType: "PAID_PROGRAM", firstPayAfterDays: 7, payAmountCents: 2200 };
    const out = toCopilotProgram(row);
    expect(out).toEqual({ id: "p1", name: "CashOut Crew", paysEarly: true });
    expect(JSON.stringify(out)).not.toMatch(/7|2200|firstPay/);
  });
  it("is false when the days are missing", () => {
    expect(toCopilotProgram({ id: "p2", name: "X", status: "active", pathType: "PAID_PROGRAM", firstPayAfterDays: null }).paysEarly).toBe(false);
  });
});
