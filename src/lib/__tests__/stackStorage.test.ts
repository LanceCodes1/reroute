import { describe, it, expect } from "vitest";
import { STACK_STORAGE_KEY, clearStack, readStack, writeStack } from "@/lib/stack/stackStorage";

const AVAILABLE = ["prog-a", "prog-b", "prog-c"];
const GOOD = { a: { programId: "prog-a", startMonth: 1 }, b: { programId: "prog-b", startMonth: 4 } };

const store = (initial: Record<string, string> = {}) => {
  const data: Record<string, string> = { ...initial };
  return {
    data,
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => void (data[k] = v),
    removeItem: (k: string) => void delete data[k],
  };
};
const saved = (v: unknown) => store({ [STACK_STORAGE_KEY]: typeof v === "string" ? v : JSON.stringify(v) });
const throwing = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
  removeItem: () => {
    throw new Error("blocked");
  },
};

describe("stack storage (browser only, U18)", () => {
  it("1. a save reads back correctly", () => {
    const s = store();
    writeStack(s, GOOD);
    expect(STACK_STORAGE_KEY).toBe("reroute.stack.v1");
    expect(readStack(s, AVAILABLE)).toEqual(GOOD);
  });

  it.each([
    ["bad JSON", "{not json"],
    ["the wrong version", JSON.stringify({ v: 2, ...GOOD })],
    ["no version", JSON.stringify(GOOD)],
    ["a missing pick", JSON.stringify({ v: 1, a: GOOD.a })],
    ["a pick without an id", JSON.stringify({ v: 1, a: { startMonth: 1 }, b: GOOD.b })],
    ["a non-object", JSON.stringify([1, 2])],
    ["null", "null"],
  ])("2. %s reads as nothing saved", (_w, raw) => {
    expect(readStack(saved(raw), AVAILABLE)).toBeNull();
  });

  it.each([0, 13, 2.5, -1, "3", null])("3. a start month of %s is dropped (nothing saved)", (startMonth) => {
    expect(readStack(saved({ v: 1, a: { programId: "prog-a", startMonth }, b: GOOD.b }), AVAILABLE)).toBeNull();
  });

  it("4. an id that's no longer available (retired or unknown) is dropped", () => {
    expect(readStack(saved({ v: 1, a: { programId: "prog-gone", startMonth: 1 }, b: GOOD.b }), AVAILABLE)).toBeNull();
    expect(readStack(saved({ v: 1, ...GOOD }), ["prog-a"])).toBeNull();
  });

  it("5. blocked or missing storage never crashes: reads as nothing saved, writes and clears do nothing", () => {
    expect(readStack(null, AVAILABLE)).toBeNull();
    expect(readStack(throwing, AVAILABLE)).toBeNull();
    expect(() => writeStack(null, GOOD)).not.toThrow();
    expect(() => writeStack(throwing, GOOD)).not.toThrow();
    expect(() => clearStack(throwing)).not.toThrow();
  });

  it("6. what's written holds only ids and start months, never money", () => {
    const s = store();
    writeStack(s, { ...GOOD, extra: { mid: 380000 } } as unknown as typeof GOOD);
    expect(JSON.parse(s.data[STACK_STORAGE_KEY])).toEqual({ v: 1, ...GOOD });
    const s2 = saved({ v: 1, ...GOOD });
    clearStack(s2);
    expect(s2.data[STACK_STORAGE_KEY]).toBeUndefined();
  });
});
