import { createHash } from "node:crypto";
import { describe, it, expect } from "vitest";
import { hashSubmitter } from "@/lib/reports/hashSubmitter";

const ID = "3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b";

describe("hashSubmitter", () => {
  it("1. returns the lowercase sha256 hex of the cookie id", () => {
    expect(hashSubmitter(ID)).toBe(createHash("sha256").update(ID).digest("hex"));
  });

  it("2. is stable for the same id", () => {
    expect(hashSubmitter(ID)).toBe(hashSubmitter(ID));
  });

  it("3. differs for different ids", () => {
    expect(hashSubmitter(ID)).not.toBe(hashSubmitter("00000000-0000-4000-8000-000000000000"));
  });

  it("4. never contains the raw id", () => {
    expect(hashSubmitter(ID)).not.toContain(ID);
    expect(hashSubmitter(ID)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("5. normalises case so an upper-case uuid hashes the same", () => {
    expect(hashSubmitter(ID.toUpperCase())).toBe(hashSubmitter(ID));
  });

  it.each([
    ["empty", ""],
    ["blank", "   "],
    ["not a uuid", "hello"],
    ["uuid with extra text", `${ID}x`],
  ])("6. throws for a malformed id (%s)", (_label, bad) => {
    expect(() => hashSubmitter(bad)).toThrow();
  });

  it("7. throws for a non-string", () => {
    expect(() => hashSubmitter(undefined as unknown as string)).toThrow();
  });
});
