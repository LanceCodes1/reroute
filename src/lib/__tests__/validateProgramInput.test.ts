import { describe, it, expect } from "vitest";
import { validateProgramInput } from "@/lib/validateProgramInput";

const base = { name: "Sample Welding Program", orgName: "Sample Org", payType: "not_specified" };

function errorsOf(raw: Record<string, string>) {
  const r = validateProgramInput(raw);
  if (r.ok) throw new Error("expected validation to fail");
  return r.errors;
}

function dataOf(raw: Record<string, string>) {
  const r = validateProgramInput(raw);
  if (!r.ok) throw new Error("expected ok, got " + JSON.stringify(r.errors));
  return r.data;
}

describe("validateProgramInput", () => {
  it("1. minimal valid input passes, optional fields become null", () => {
    const d = dataOf(base);
    expect(d.name).toBe("Sample Welding Program");
    expect(d.area).toBeNull();
    expect(d.infoUrl).toBeNull();
    expect(d.payAmountCents).toBeNull();
    expect(d.conditionsStatus).toBe("unknown");
  });

  it("2. name and orgName are required", () => {
    const e = errorsOf({ ...base, name: "", orgName: "   " });
    expect(e.name).toBeTruthy();
    expect(e.orgName).toBeTruthy();
  });

  it("3. strings are trimmed", () => {
    const d = dataOf({ ...base, name: "  Padded  ", area: "  Oakland ", shortDescription: "  hi " });
    expect(d.name).toBe("Padded");
    expect(d.area).toBe("Oakland");
    expect(d.shortDescription).toBe("hi");
  });

  it("4. name over 120 characters is rejected, exactly 120 passes", () => {
    expect(errorsOf({ ...base, name: "a".repeat(121) }).name).toBeTruthy();
    expect(dataOf({ ...base, name: "a".repeat(120) }).name).toHaveLength(120);
  });

  it("5. long description, duration and notes are rejected", () => {
    const e = errorsOf({
      ...base,
      shortDescription: "a".repeat(501),
      duration: "a".repeat(81),
      conditionsNote: "a".repeat(301),
    });
    expect(e.shortDescription).toBeTruthy();
    expect(e.duration).toBeTruthy();
    expect(e.conditionsNote).toBeTruthy();
  });

  it("6. pay type must be an allowed value", () => {
    expect(errorsOf({ ...base, payType: "bitcoin" }).payType).toBeTruthy();
    expect(errorsOf({ ...base, payType: "" }).payType).toBeTruthy();
  });

  it("7. hourly: dollars convert to integer cents", () => {
    const d = dataOf({ ...base, payType: "hourly", payAmount: "18.50" });
    expect(d.payAmountCents).toBe(1850);
  });

  it("8. cents rounding avoids float errors (19.99 -> 1999)", () => {
    expect(dataOf({ ...base, payType: "total", payAmount: "19.99" }).payAmountCents).toBe(1999);
  });

  it("9. negative, NaN, and non-numeric pay amounts are rejected", () => {
    for (const bad of ["-5", "abc", "NaN", "Infinity", "1e999"]) {
      expect(errorsOf({ ...base, payType: "hourly", payAmount: bad }).payAmount).toBeTruthy();
    }
  });

  it("10. cash pay types need an amount above zero", () => {
    expect(errorsOf({ ...base, payType: "hourly", payAmount: "" }).payAmount).toBeTruthy();
    expect(errorsOf({ ...base, payType: "total", payAmount: "0" }).payAmount).toBeTruthy();
  });

  it("11. per_period requires a period from the allowed list", () => {
    expect(errorsOf({ ...base, payType: "per_period", payAmount: "200" }).payPeriod).toBeTruthy();
    expect(
      errorsOf({ ...base, payType: "per_period", payAmount: "200", payPeriod: "year" }).payPeriod,
    ).toBeTruthy();
    const d = dataOf({ ...base, payType: "per_period", payAmount: "200", payPeriod: "two_weeks" });
    expect(d.payPeriod).toBe("two_weeks");
  });

  it("12. milestone requires a whole number of milestones of at least 1", () => {
    const m = { ...base, payType: "milestone", payAmount: "500" };
    expect(errorsOf(m).payMilestones).toBeTruthy();
    expect(errorsOf({ ...m, payMilestones: "0" }).payMilestones).toBeTruthy();
    expect(errorsOf({ ...m, payMilestones: "2.5" }).payMilestones).toBeTruthy();
    expect(dataOf({ ...m, payMilestones: "3" }).payMilestones).toBe(3);
  });

  it("13. non_cash requires at least one item; items split by line and trimmed", () => {
    expect(errorsOf({ ...base, payType: "non_cash" }).payItems).toBeTruthy();
    const d = dataOf({ ...base, payType: "non_cash", payItems: " Tools \n\n Boots  \n" });
    expect(d.payItems).toEqual(["Tools", "Boots"]);
  });

  it("14. max pay below the amount is rejected; a valid range passes", () => {
    const h = { ...base, payType: "hourly", payAmount: "20" };
    expect(errorsOf({ ...h, payMaxAmount: "15" }).payMaxAmount).toBeTruthy();
    expect(dataOf({ ...h, payMaxAmount: "25" }).payMaxAmountCents).toBe(2500);
  });

  it("15. fields that don't apply to the pay type are cleared", () => {
    const d = dataOf({
      ...base,
      payType: "not_specified",
      payAmount: "20",
      payPeriod: "week",
      payMilestones: "3",
      payItems: "Tools",
    });
    expect(d.payAmountCents).toBeNull();
    expect(d.payPeriod).toBeNull();
    expect(d.payMilestones).toBeNull();
    expect(d.payItems).toEqual([]);
  });

  it("16. info URL must be http(s); javascript: and junk are rejected", () => {
    expect(errorsOf({ ...base, infoUrl: "javascript:alert(1)" }).infoUrl).toBeTruthy();
    expect(errorsOf({ ...base, infoUrl: "not a url" }).infoUrl).toBeTruthy();
    expect(dataOf({ ...base, infoUrl: " https://example.org/apply " }).infoUrl).toBe(
      "https://example.org/apply",
    );
  });

  it("17. conditions status must be allowed; blank defaults to unknown", () => {
    expect(errorsOf({ ...base, conditionsStatus: "maybe" }).conditionsStatus).toBeTruthy();
    expect(dataOf({ ...base, conditionsStatus: "confirmed" }).conditionsStatus).toBe("confirmed");
  });

  it("18. all errors are reported at once, not just the first", () => {
    const e = errorsOf({ name: "", orgName: "", payType: "hourly", payAmount: "-1" });
    expect(Object.keys(e).sort()).toEqual(["name", "orgName", "payAmount"]);
  });

  it("19. pay extras are split by line and capped at 10 items", () => {
    const many = Array.from({ length: 11 }, (_, i) => `x${i}`).join("\n");
    expect(errorsOf({ ...base, payType: "hourly", payAmount: "20", payExtras: many }).payExtras).toBeTruthy();
  });
});
