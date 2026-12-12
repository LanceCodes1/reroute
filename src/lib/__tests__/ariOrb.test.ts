import { describe, expect, it } from "vitest";
import {
  GREETED_KEY,
  GREETING,
  ariOrbDisabled,
  candidateIds,
  compareBarShowing,
  markGreeted,
  orbHiddenOn,
  orbReturnTo,
  shouldGreet,
  validOrbIds,
} from "@/lib/ariOrb";

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

describe("off switch", () => {
  it("1. only ARI_ORB_DISABLED=1 turns the orb off", () => {
    expect(ariOrbDisabled("1")).toBe(true);
    for (const v of [undefined, "", "0", "true", "yes", " 1"]) expect(ariOrbDisabled(v), String(v)).toBe(false);
  });
});

describe("where the orb is hidden", () => {
  it("2. hidden on /ari, /sign-in and /navigator and below them; shown everywhere else", () => {
    for (const p of ["/ari", "/ari/x", "/sign-in", "/sign-in/factor-one", "/navigator", "/navigator/programs/new"]) expect(orbHiddenOn(p), p).toBe(true);
    for (const p of ["/", "/programs", "/programs/prog-1", "/compare", "/routes", "/about", "/whats-next", "/stack", "/arigato", "/navigators", "/sign-inx"]) expect(orbHiddenOn(p), p).toBe(false);
  });
});

describe("greeting bubble", () => {
  it("3. the words are Lance's", () => {
    expect(GREETING).toBe("Want me to walk you through it?");
  });

  it("4. only on the landing page, and once per visit", () => {
    const s = memory();
    expect(shouldGreet("/programs", s)).toBe(false);
    expect(shouldGreet("/compare", s)).toBe(false);
    expect(shouldGreet("/", s)).toBe(true);
    markGreeted(s);
    expect(s.getItem(GREETED_KEY)).toBe("1");
    expect(shouldGreet("/", s)).toBe(false);
  });

  it("5. blocked storage: no greeting (never a crash, never a repeat)", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(shouldGreet("/", blocked)).toBe(false);
    expect(() => markGreeted(blocked)).not.toThrow();
    expect(shouldGreet("/", null)).toBe(false);
  });
});

describe("which programs the orb asks about (what the browser proposes; the server checks)", () => {
  it("6. /compare?ids=… wins", () => {
    expect(candidateIds({ pathname: "/compare", search: "?ids=a,b,c", picksRaw: JSON.stringify(["x", "y"]) })).toEqual(["a", "b", "c"]);
  });

  it("7. otherwise this tab's picks, if there are 2 or 3", () => {
    expect(candidateIds({ pathname: "/programs", search: "", picksRaw: JSON.stringify(["x", "y"]) })).toEqual(["x", "y"]);
    expect(candidateIds({ pathname: "/programs", search: "", picksRaw: JSON.stringify(["x"]) })).toEqual([]);
    expect(candidateIds({ pathname: "/", search: "", picksRaw: null })).toEqual([]);
  });

  it("8. never reads ids from other pages' addresses", () => {
    expect(candidateIds({ pathname: "/programs", search: "?ids=a,b", picksRaw: null })).toEqual([]);
  });
});

describe("validOrbIds (server side): at most 3 well-formed ids, else null", () => {
  it("9. accepts 2 or 3 clean, distinct ids", () => {
    expect(validOrbIds(["prog-a", "prog-b"])).toEqual(["prog-a", "prog-b"]);
    expect(validOrbIds(["a", "b", "c"])).toEqual(["a", "b", "c"]);
  });

  it("10. rejects anything else: not an array, more than 3, odd characters, non-strings, too long, empty", () => {
    for (const bad of [null, undefined, "a,b", 5, {}, [], ["a", "b", "c", "d"], ["a", "b c"], ["a", "b;DROP"], ["a", 2], ["a", ""], ["a", "x".repeat(65)], ["a", "../b"]]) {
      expect(validOrbIds(bad), JSON.stringify(bad)).toBeNull();
    }
  });

  it("11. repeats are dropped (a, a, b is a and b)", () => {
    expect(validOrbIds(["a", "a", "b"])).toEqual(["a", "b"]);
  });
});

describe("Compare bar lift and sign-in return", () => {
  it("12. the orb lifts above the Compare bar only where the bar can show: Programs pages with something picked", () => {
    expect(compareBarShowing("/programs", 1)).toBe(true);
    expect(compareBarShowing("/programs/prog-1", 2)).toBe(true);
    expect(compareBarShowing("/programs", 0)).toBe(false);
    expect(compareBarShowing("/routes", 3)).toBe(false);
    expect(compareBarShowing("/", 3)).toBe(false);
  });

  it("13. sign-in from the panel comes back to the same page with its query (ids); a bad address falls back to /", () => {
    expect(orbReturnTo({ pathname: "/compare", search: "?ids=a,b", hash: "" })).toBe("/compare?ids=a,b");
    expect(orbReturnTo({ pathname: "/programs", search: "", hash: "" })).toBe("/programs");
    expect(orbReturnTo({ pathname: "/", search: "", hash: "" })).toBe("/");
    expect(orbReturnTo({ pathname: "//evil.example", search: "", hash: "" })).toBe("/");
  });
});

