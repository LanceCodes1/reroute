import { describe, it, expect } from "vitest";
import { validateReportInput, type ReportValidation } from "@/lib/reports/validateReportInput";

// Dec 1, 2026, 9 p.m. Pacific (Dec 2 UTC): the current Pacific month is 2026-12.
const NOW = new Date("2026-12-02T05:00:00Z");
const valid = { programId: "prog_1", exitMonth: "2026-03", jobWithin90Days: "yes" };

function ok(r: ReportValidation) {
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r.errors)}`);
  return r.data;
}
function errors(r: ReportValidation) {
  if (r.ok) throw new Error("expected errors");
  return r.errors;
}

describe("validateReportInput: happy path", () => {
  it("1. accepts a valid report and returns only the three stored fields", () => {
    expect(ok(validateReportInput(valid, NOW))).toEqual({
      programId: "prog_1",
      exitDate: new Date("2026-04-01T06:59:59.999Z"),
      jobWithin90Days: "yes",
    });
  });

  it.each(["yes", "no", "unknown"])("2. accepts jobWithin90Days=%s", (answer) => {
    expect(ok(validateReportInput({ ...valid, jobWithin90Days: answer }, NOW)).jobWithin90Days).toBe(answer);
  });

  it("3. trims the program id and the month", () => {
    const d = ok(validateReportInput({ ...valid, programId: "  prog_1 ", exitMonth: " 2026-03 " }, NOW));
    expect(d.programId).toBe("prog_1");
  });

  it("4. ignores injected fields (status, verification, isSample, reporterId, submitterHash)", () => {
    const d = ok(
      validateReportInput(
        { ...valid, status: "approved", verification: "org_confirmed", isSample: "true", reporterId: "u", submitterHash: "x" },
        NOW,
      ),
    );
    expect(Object.keys(d).sort()).toEqual(["exitDate", "jobWithin90Days", "programId"]);
  });
});

describe("validateReportInput: exitDate is the last moment of the month, Pacific", () => {
  it.each([
    ["2026-03", "2026-04-01T06:59:59.999Z"], // DST starts in March; Mar 31 is PDT
    ["2026-10", "2026-11-01T06:59:59.999Z"], // Oct 31 is still PDT
    ["2026-11", "2026-12-01T07:59:59.999Z"], // DST ends Nov 1; Nov 30 is PST
    ["2026-02", "2026-03-01T07:59:59.999Z"], // short month, PST
    ["2024-02", "2024-03-01T07:59:59.999Z"], // leap year
    ["2025-12", "2026-01-01T07:59:59.999Z"], // December rolls into January
    ["2000-01", "2000-02-01T07:59:59.999Z"], // earliest allowed month
  ])("5. %s → %s", (month, iso) => {
    expect(ok(validateReportInput({ ...valid, exitMonth: month }, NOW)).exitDate.toISOString()).toBe(iso);
  });

  it("6. allows the current Pacific month (its end can be in the future; it counts as too early)", () => {
    expect(ok(validateReportInput({ ...valid, exitMonth: "2026-12" }, NOW)).exitDate.toISOString()).toBe(
      "2027-01-01T07:59:59.999Z",
    );
  });
});

describe("validateReportInput: errors", () => {
  it("7. rejects next month", () => {
    expect(errors(validateReportInput({ ...valid, exitMonth: "2027-01" }, NOW))).toHaveProperty("exitMonth");
  });

  it("8. uses the Pacific month, not UTC: Dec 1 UTC early morning is still November in Pacific", () => {
    const lateNov = new Date("2026-12-01T07:30:00Z"); // Nov 30, 11:30 p.m. PST
    expect(errors(validateReportInput({ ...valid, exitMonth: "2026-12" }, lateNov))).toHaveProperty("exitMonth");
    expect(ok(validateReportInput({ ...valid, exitMonth: "2026-11" }, lateNov)).exitDate).toBeInstanceOf(Date);
  });

  it("9. rejects months before 2000-01", () => {
    expect(errors(validateReportInput({ ...valid, exitMonth: "1999-12" }, NOW))).toHaveProperty("exitMonth");
  });

  it.each([undefined, "", "2026-3", "2026-13", "2026-00", "03-2026", "2026-03-15", "abcd-ef", "2026/03"])(
    "10. rejects a malformed exitMonth (%s)",
    (bad) => {
      expect(errors(validateReportInput({ ...valid, exitMonth: bad }, NOW))).toHaveProperty("exitMonth");
    },
  );

  it.each([undefined, "", "maybe", "YES", "approved"])("11. rejects jobWithin90Days=%s", (bad) => {
    expect(errors(validateReportInput({ ...valid, jobWithin90Days: bad }, NOW))).toHaveProperty("jobWithin90Days");
  });

  it.each([undefined, "", "   ", "x".repeat(101)])("12. rejects a bad programId (%s)", (bad) => {
    expect(errors(validateReportInput({ ...valid, programId: bad }, NOW))).toHaveProperty("programId");
  });

  it("13. reports every bad field at once", () => {
    expect(Object.keys(errors(validateReportInput({}, NOW))).sort()).toEqual([
      "exitMonth",
      "jobWithin90Days",
      "programId",
    ]);
  });

  it("14. throws when now is not a valid Date", () => {
    expect(() => validateReportInput(valid, new Date("nope"))).toThrow();
  });
});
