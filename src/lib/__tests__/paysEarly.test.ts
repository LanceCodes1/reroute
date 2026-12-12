import { describe, expect, it } from "vitest";
import { paysEarly } from "../paysEarly";

const base = { status: "active" as const };

describe("paysEarly", () => {
  it("a paid program with first pay at 30 days or sooner pays early", () => {
    expect(paysEarly({ ...base, pathType: "PAID_PROGRAM", firstPayAfterDays: 7 })).toBe(true);
    expect(paysEarly({ ...base, pathType: "PAID_PROGRAM", firstPayAfterDays: 30 })).toBe(true); // 30 is in
    expect(paysEarly({ ...base, pathType: "PAID_PROGRAM", firstPayAfterDays: 0 })).toBe(true);
  });
  it("31 days is not early", () => {
    expect(paysEarly({ ...base, pathType: "PAID_PROGRAM", firstPayAfterDays: 31 })).toBe(false);
  });
  it("a JOB pays early, with or without a first-pay day count", () => {
    expect(paysEarly({ ...base, pathType: "JOB", firstPayAfterDays: null })).toBe(true);
    expect(paysEarly({ ...base, pathType: "JOB", firstPayAfterDays: 90 })).toBe(true);
  });
  it("TRAINING never does (it pays after the program)", () => {
    expect(paysEarly({ ...base, pathType: "TRAINING", firstPayAfterDays: 7 })).toBe(false);
  });
  it("null or unknown values are false, never a guess", () => {
    expect(paysEarly({ ...base, pathType: "PAID_PROGRAM", firstPayAfterDays: null })).toBe(false);
    expect(paysEarly({ ...base, pathType: "PAID_PROGRAM" })).toBe(false);
    expect(paysEarly({ ...base, pathType: null, firstPayAfterDays: 7 })).toBe(false);
    expect(paysEarly({ ...base })).toBe(false);
    expect(paysEarly({ ...base, pathType: "SOMETHING_NEW", firstPayAfterDays: 7 })).toBe(false);
  });
  it("a retired (or pending, or unknown-status) program is never early", () => {
    expect(paysEarly({ status: "retired", pathType: "JOB", firstPayAfterDays: null })).toBe(false);
    expect(paysEarly({ status: "retired", pathType: "PAID_PROGRAM", firstPayAfterDays: 7 })).toBe(false);
    expect(paysEarly({ status: "pending", pathType: "JOB", firstPayAfterDays: null })).toBe(false);
    expect(paysEarly({ pathType: "JOB", firstPayAfterDays: null })).toBe(false);
  });
});
