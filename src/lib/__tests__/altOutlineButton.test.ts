import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ALT_OUTLINE_CLASS } from "@/components/ui/button";

// Brand-fix (Dec 9): "Open in Claude/ChatGPT" and "Get my quick summary" are the same teal-green outline button.
describe("teal-green outline button", () => {
  it("is outline: teal-green border and text, a tint (never solid) on hover and focus", () => {
    expect(ALT_OUTLINE_CLASS).toContain("border-alt-text");
    expect(ALT_OUTLINE_CLASS).toContain("text-alt-text");
    expect(ALT_OUTLINE_CLASS).toContain("hover:bg-alt/10");
    expect(ALT_OUTLINE_CLASS).toContain("focus-visible:bg-alt/10");
    expect(ALT_OUTLINE_CLASS).not.toMatch(/(^|\s)bg-alt(\s|$)/);
  });
  it("both the quick-summary button and the Open links use it (one source, so they cannot drift)", () => {
    expect(readFileSync("src/components/AskAriPanel.tsx", "utf8")).toContain("ALT_OUTLINE_CLASS");
    expect(readFileSync("src/components/AskOutside.tsx", "utf8")).toContain("ALT_OUTLINE_CLASS");
  });
});
