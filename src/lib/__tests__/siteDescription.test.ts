import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

// Dec 11 (Lance): the site description matches the new hero subline, word for word.
const LINE = "Paid programs for people coming home. See what each one pays and where people who went before you ended up.";

describe("site description", () => {
  it("1. the manifest's description is Lance's line", () => {
    expect(manifest().description).toBe(LINE);
  });

  it("2. the page metadata's description (layout.tsx) is Lance's line, and the old one is gone", () => {
    const src = readFileSync("src/app/layout.tsx", "utf8");
    expect(src).toContain(`description: "${LINE}"`);
    expect(src).not.toContain("actually landed");
  });
});
