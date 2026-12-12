import { describe, expect, it } from "vitest";
import { copilotPage, copilotShownOn, idsOnPage, pageNotes } from "../pages";

describe("copilotShownOn / copilotPage", () => {
  it.each([
    ["/programs", "browse"],
    ["/programs/prog-cashout-crew", "program"],
    ["/compare", "compare"],
    ["/stack", "stack"],
    ["/routes", "routes"],
    ["/flyer-drop", "flyer"],
  ])("%s is shown (%s)", (path, key) => {
    expect(copilotPage(path)).toBe(key);
    expect(copilotShownOn(path)).toBe(true);
  });
  it.each(["/", "/about", "/about/creator", "/whats-next", "/navigator", "/navigator/programs/new", "/sign-in", "/sign-in/factor-one", "/ari", "/programsX", "/nope"])(
    "%s is not shown",
    (path) => {
      expect(copilotPage(path)).toBeNull();
      expect(copilotShownOn(path)).toBe(false);
    },
  );
});

describe("idsOnPage", () => {
  it("compare: the ids in the address", () => {
    expect(idsOnPage("compare", "/compare", "?ids=a,b,c")).toEqual(["a", "b", "c"]);
  });
  it("stack: the ids in the address", () => {
    expect(idsOnPage("stack", "/stack", "?ids=a,b")).toEqual(["a", "b"]);
  });
  it("a program page: its own id", () => {
    expect(idsOnPage("program", "/programs/prog-x", "")).toEqual(["prog-x"]);
  });
  it("browse, routes, flyer: none; junk is dropped", () => {
    expect(idsOnPage("browse", "/programs", "?ids=a")).toEqual([]);
    expect(idsOnPage("compare", "/compare", "?ids=a,../../x,b")).toEqual(["a", "b"]);
  });
});

describe("pageNotes", () => {
  it("every shown page has notes that say what is on screen", () => {
    for (const key of ["browse", "program", "compare", "stack", "routes", "flyer"] as const) expect(pageNotes(key).length).toBeGreaterThan(40);
  });
  it("includes the existing page guide's steps", () => {
    expect(pageNotes("compare")).toContain("Path Builder");
    expect(pageNotes("stack")).toContain("First program");
  });
  it("the notes carry no digits or number words, so the model has none to copy into a reply", () => {
    for (const key of ["browse", "program", "compare", "stack", "routes", "flyer"] as const) {
      expect(pageNotes(key), key).not.toMatch(/[0-9$%]|\b(?:two|three|four|five|six|ten|dozen|hundred|percent)\b/i);
    }
  });
  it("the routes notes say what each road is built around (facts, no choosing)", () => {
    expect(pageNotes("routes")).toMatch(/short-term income[^.]*quick/i);
  });
  it("flyer notes say it takes a photo and a navigator checks it", () => {
    expect(pageNotes("flyer")).toMatch(/photo/i);
    expect(pageNotes("flyer")).toMatch(/navigator/i);
  });
});
