import { describe, expect, it } from "vitest";
import { GREETINGS, GREETED_KEY, greetingFor, hasGreeted, markGreeted, skipsHello } from "../greeting";

describe("greetingFor", () => {
  it("every page the spark shows on has one short line (8 words max, no digits)", () => {
    for (const key of ["browse", "program", "compare", "stack", "routes", "flyer"] as const) {
      const g = greetingFor(key);
      expect(g.split(/\s+/).length, key).toBeLessThanOrEqual(8);
      expect(g, key).not.toMatch(/\d/);
    }
  });
  it("Browse asks about a quick tour", () => {
    expect(greetingFor("browse")).toBe("Want a quick tour of this page?");
  });
  it("only the six pages have a line", () => {
    expect(Object.keys(GREETINGS).sort()).toEqual(["browse", "compare", "flyer", "program", "routes", "stack"]);
  });
});

describe("first visit to a page each session", () => {
  it("nothing seen yet: not greeted", () => {
    expect(hasGreeted(null, "browse")).toBe(false);
  });
  it("marking a page greets it once; other pages stay new", () => {
    const raw = markGreeted(null, "browse");
    expect(hasGreeted(raw, "browse")).toBe(true);
    expect(hasGreeted(raw, "compare")).toBe(false);
    expect(markGreeted(raw, "browse")).toBe(raw); // no repeats
  });
  it("junk in storage counts as nothing seen", () => {
    expect(hasGreeted("{{not json", "browse")).toBe(false);
    expect(hasGreeted('{"a":1}', "browse")).toBe(false);
    expect(JSON.parse(markGreeted("{{not json", "stack"))).toEqual(["stack"]);
  });
  it("the storage key is versioned", () => {
    expect(GREETED_KEY).toBe("reroute.copilotGreeted.v1");
  });
});

describe("pages that never get a hello", () => {
  it("Compare is full of text the hello would cover: it is skipped there, every other page still greets", () => {
    expect(skipsHello("compare")).toBe(true);
    for (const key of ["browse", "program", "stack", "routes", "flyer"] as const) expect(skipsHello(key), key).toBe(false);
  });
});
