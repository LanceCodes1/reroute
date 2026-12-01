import { describe, it, expect } from "vitest";
import { parseCompareIds } from "@/lib/parseCompareIds";

describe("parseCompareIds", () => {
  it("1. splits a comma list", () => {
    expect(parseCompareIds("a,b,c")).toEqual({ ids: ["a", "b", "c"], extraCount: 0 });
  });

  it("2. undefined gives no ids", () => {
    expect(parseCompareIds(undefined)).toEqual({ ids: [], extraCount: 0 });
  });

  it("3. an empty string gives no ids", () => {
    expect(parseCompareIds("")).toEqual({ ids: [], extraCount: 0 });
  });

  it("4. trims whitespace around ids", () => {
    expect(parseCompareIds(" a , b ")).toEqual({ ids: ["a", "b"], extraCount: 0 });
  });

  it("5. drops blank entries", () => {
    expect(parseCompareIds("a,,b,")).toEqual({ ids: ["a", "b"], extraCount: 0 });
  });

  it("6. dedupes, first one wins", () => {
    expect(parseCompareIds("a,b,a")).toEqual({ ids: ["a", "b"], extraCount: 0 });
  });

  it("7. caps at 3 and counts the extras", () => {
    expect(parseCompareIds("a,b,c,d")).toEqual({ ids: ["a", "b", "c"], extraCount: 1 });
  });

  it("8. joins a repeated key", () => {
    expect(parseCompareIds(["a,b", "c"])).toEqual({ ids: ["a", "b", "c"], extraCount: 0 });
  });

  it("9. keeps the picked order", () => {
    expect(parseCompareIds("c,a,b")).toEqual({ ids: ["c", "a", "b"], extraCount: 0 });
  });

  it("10. dedupes before the cap", () => {
    expect(parseCompareIds("a,a,b,c")).toEqual({ ids: ["a", "b", "c"], extraCount: 0 });
  });

  it("11. output has exactly the 2 keys", () => {
    expect(Object.keys(parseCompareIds("a,b")).sort()).toEqual(["extraCount", "ids"]);
  });
});
