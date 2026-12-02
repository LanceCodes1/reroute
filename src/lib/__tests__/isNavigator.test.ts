import { describe, it, expect } from "vitest";
import { isNavigator } from "@/lib/isNavigator";

describe("isNavigator", () => {
  it("1. missing metadata (undefined) is not a navigator", () => {
    expect(isNavigator(undefined)).toBe(false);
  });

  it("2. null metadata is not a navigator", () => {
    expect(isNavigator(null)).toBe(false);
  });

  it("3. empty metadata (no role) is not a navigator", () => {
    expect(isNavigator({})).toBe(false);
  });

  it("4. metadata that is not an object is not a navigator", () => {
    expect(isNavigator("navigator")).toBe(false);
    expect(isNavigator(42)).toBe(false);
    expect(isNavigator(true)).toBe(false);
  });

  it("5. an array is not a navigator, even holding the role", () => {
    expect(isNavigator(["navigator"])).toBe(false);
    expect(isNavigator([{ role: "navigator" }])).toBe(false);
  });

  it("6. a role that is not a string is not a navigator", () => {
    expect(isNavigator({ role: true })).toBe(false);
    expect(isNavigator({ role: ["navigator"] })).toBe(false);
    expect(isNavigator({ role: { name: "navigator" } })).toBe(false);
    expect(isNavigator({ role: null })).toBe(false);
  });

  it("7. a different role is not a navigator", () => {
    expect(isNavigator({ role: "participant" })).toBe(false);
    expect(isNavigator({ role: "admin" })).toBe(false);
    expect(isNavigator({ role: "" })).toBe(false);
  });

  it("8. casing must match exactly", () => {
    expect(isNavigator({ role: "Navigator" })).toBe(false);
    expect(isNavigator({ role: "NAVIGATOR" })).toBe(false);
  });

  it("9. surrounding whitespace does not match", () => {
    expect(isNavigator({ role: " navigator" })).toBe(false);
    expect(isNavigator({ role: "navigator " })).toBe(false);
  });

  it("10. a lookalike key does not count", () => {
    expect(isNavigator({ Role: "navigator" })).toBe(false);
    expect(isNavigator({ roles: ["navigator"] })).toBe(false);
  });

  it("11. a role inherited from the prototype does not count", () => {
    expect(isNavigator(Object.create({ role: "navigator" }))).toBe(false);
  });

  it("12. the valid role is a navigator", () => {
    expect(isNavigator({ role: "navigator" })).toBe(true);
  });

  it("13. extra fields alongside the valid role are fine", () => {
    expect(isNavigator({ role: "navigator", team: "east", since: 2026 })).toBe(true);
  });
});
