import { describe, expect, it } from "vitest";
import { CONFIRM_DELAY_MS, confirmReady, isConfirmed, splitByStatus } from "@/lib/lifecycleConfirm";

describe("confirmReady", () => {
  it("is false before the confirm step is armed", () => {
    expect(confirmReady(null, 10_000)).toBe(false);
  });

  it("ignores a click inside the delay (the second half of a double-click)", () => {
    expect(confirmReady(1_000, 1_000)).toBe(false);
    expect(confirmReady(1_000, 1_000 + CONFIRM_DELAY_MS - 1)).toBe(false);
  });

  it("accepts a click once the delay has passed", () => {
    expect(confirmReady(1_000, 1_000 + CONFIRM_DELAY_MS)).toBe(true);
    expect(confirmReady(1_000, 60_000)).toBe(true);
  });

  it("is false if the clock went backwards", () => {
    expect(confirmReady(5_000, 4_000)).toBe(false);
  });
});

describe("isConfirmed", () => {
  const fd = (entries: [string, string][]) => {
    const f = new FormData();
    for (const [k, v] of entries) f.append(k, v);
    return f;
  };

  it("is true only for confirm=yes", () => {
    expect(isConfirmed(fd([["confirm", "yes"]]))).toBe(true);
  });

  it("is false when missing, empty, or any other value", () => {
    expect(isConfirmed(fd([]))).toBe(false);
    expect(isConfirmed(fd([["confirm", ""]]))).toBe(false);
    expect(isConfirmed(fd([["confirm", "YES"]]))).toBe(false);
    expect(isConfirmed(fd([["confirm", "yes "]]))).toBe(false);
    expect(isConfirmed(fd([["confirm", "true"]]))).toBe(false);
  });

  it("is false for a file value", () => {
    const f = new FormData();
    f.append("confirm", new Blob(["yes"]));
    expect(isConfirmed(f)).toBe(false);
  });

  it("is false when confirm is sent twice with different values", () => {
    expect(isConfirmed(fd([["confirm", "yes"], ["confirm", "no"]]))).toBe(false);
  });
});

// Changed Dec 9 (Flyer Drop v2, Lance approved): three groups. Pending flyers wait in their own list, so they are never
// shown beside Un-retire (which would put them live with no approval). Same checks, plus the pending ones.
describe("splitByStatus", () => {
  const p = (id: string, status: string) => ({ id, status });

  it("splits active, waiting (pending) and retired, keeping input order", () => {
    const { active, waiting, retired } = splitByStatus([
      p("a", "active"),
      p("w1", "pending"),
      p("r1", "retired"),
      p("b", "active"),
      p("r2", "retired"),
      p("w2", "pending"),
    ]);
    expect(active.map((x) => x.id)).toEqual(["a", "b"]);
    expect(waiting.map((x) => x.id)).toEqual(["w1", "w2"]);
    expect(retired.map((x) => x.id)).toEqual(["r1", "r2"]);
  });

  it("handles an empty list", () => {
    expect(splitByStatus([])).toEqual({ active: [], waiting: [], retired: [] });
  });

  it("never shows an unknown status in the active list", () => {
    const { active, waiting, retired } = splitByStatus([p("x", "archived"), p("a", "active")]);
    expect(active.map((x) => x.id)).toEqual(["a"]);
    expect(waiting).toEqual([]);
    expect(retired.map((x) => x.id)).toEqual(["x"]);
  });

  it("never puts a pending program in the retired list (where Un-retire lives)", () => {
    const { retired } = splitByStatus([p("w", "pending")]);
    expect(retired).toEqual([]);
  });
});
