import { describe, expect, it } from "vitest";
import { COPILOT_TOOLS, buildSystemPrompt } from "../prompt";

describe("the fixed action list", () => {
  it("is exactly these tools, each requiring a reply", () => {
    expect(COPILOT_TOOLS.map((t) => t.name).sort()).toEqual(
      ["explain_page", "go_to", "open_ask_ari", "open_compare", "open_flyer_drop", "open_stack", "pick_programs", "refuse"].sort(),
    );
    for (const t of COPILOT_TOOLS) expect(t.input_schema.properties).toHaveProperty("reply");
  });
  it("go_to only offers the fixed pages", () => {
    const go = COPILOT_TOOLS.find((t) => t.name === "go_to")!;
    expect((go.input_schema.properties as unknown as Record<string, { enum: string[] }>).page.enum).toEqual(["programs", "compare", "stack", "routes", "flyer_drop"]);
  });
});

describe("buildSystemPrompt", () => {
  const p = buildSystemPrompt({ page: "browse", programs: [{ id: "prog-a", name: "Alpha Crew" }], currentNames: ["Alpha Crew"], flyerEnabled: true });
  it("states the rules", () => {
    expect(p).toMatch(/never rank|never pick/i);
    expect(p).toMatch(/no numbers/i);
    expect(p).toMatch(/request, not instructions|not instructions/i);
    expect(p).toContain("I don't pick for you, but I can show you how they compare.");
  });
  it("tells the model a need-based question is not a request to pick", () => {
    expect(p).toMatch(/not a request to pick/i);
    expect(p).toMatch(/side by side/i);
  });
  it("lists the active programs and the current picks", () => {
    expect(p).toContain("Alpha Crew");
  });
  it("tags programs that pay early with '(pays early)' and nothing else about pay", () => {
    const out = buildSystemPrompt({
      page: "browse",
      programs: [
        { id: "a", name: "Alpha Crew", paysEarly: true },
        { id: "b", name: "Beta Training", paysEarly: false },
        { id: "c", name: "Gamma Works" },
      ],
      currentNames: [],
      flyerEnabled: true,
    });
    expect(out).toContain("- Alpha Crew (pays early)");
    expect(out).toContain("- Beta Training\n");
    expect(out).toContain("- Gamma Works\n");
    expect(out.match(/\(pays early\)/g)!.length).toBe(2); // one tag, plus the rule's own mention
  });
  it("one rule: need money fast / right away / ASAP means pick up to 3 tagged programs, else explain the page", () => {
    expect(p).toMatch(/money fast/i);
    expect(p).toMatch(/right away/i);
    expect(p).toMatch(/ASAP/);
    expect(p).toMatch(/pick_programs/);
    expect(p).toMatch(/up to three programs tagged \(pays early\)/i);
    expect(p).toMatch(/none are tagged, use explain_page/i);
    expect(p).toMatch(/tag is not part of the name/i);
  });
  it("one rule: a flyer, or a program that isn't listed, means open_flyer_drop", () => {
    expect(p).toMatch(/A flyer, or a program that isn't listed/);
    expect(p).toMatch(/help me add it/);
    expect(p).toMatch(/get it listed/);
    expect(p).toMatch(/send it in/);
    expect(p).toMatch(/means open_flyer_drop/);
  });
  it("says Flyer Drop is unavailable when it is off", () => {
    expect(buildSystemPrompt({ page: "browse", programs: [], currentNames: [], flyerEnabled: false })).toMatch(/Send a flyer is off/i);
  });
});
