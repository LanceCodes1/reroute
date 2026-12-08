import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/lib/contrast";
import { SIGN_IN_APPEARANCE, SIGN_IN_COLORS as C, SIGN_IN_INTRO } from "@/lib/signInAppearance";

// U42: Clerk's sign-in box in Reroute's light colors (DESIGN-SYSTEM.md, Sections 1 and 3).
describe("sign-in look", () => {
  it("uses Reroute's palette", () => {
    expect(C).toEqual({
      action: "#FFBF47",
      actionLabel: "#101820",
      text: "#101820",
      supporting: "#5F6B76",
      surface: "#FFFFFF",
      edge: "#5F6B76",
      link: "#995000",
      error: "#B3261E",
      focus: "#101820",
    });
  });

  it("text passes 4.5:1 and control edges 3:1 on the card", () => {
    expect(contrastRatio(C.actionLabel, C.action)).toBeGreaterThanOrEqual(4.5);
    for (const t of [C.text, C.supporting, C.link, C.error]) expect(contrastRatio(t, C.surface)).toBeGreaterThanOrEqual(4.5);
    for (const e of [C.edge, C.focus]) expect(contrastRatio(e, C.surface)).toBeGreaterThanOrEqual(3);
  });

  it("never puts amber text on white (links are Burnt Amber)", () => {
    expect(contrastRatio(C.action, C.surface)).toBeLessThan(3);
    const v = SIGN_IN_APPEARANCE.variables;
    expect(v.colorPrimary).toBe(C.action);
    expect(v.colorPrimaryForeground).toBe(C.actionLabel);
    const link = SIGN_IN_APPEARANCE.elements.footerActionLink as { color: string };
    expect(link.color).toBe(C.link);
  });

  it("keeps Clerk's footer ('Secured by Clerk') and has no hard-coded Clerk ids or domains", () => {
    const json = JSON.stringify(SIGN_IN_APPEARANCE);
    expect(json).not.toMatch(/footer"\s*:\s*\{[^}]*display[^}]*none/);
    expect(json).not.toMatch(/clerk\.(accounts|com|dev)|pk_(test|live)_|sk_/);
  });

  it("the line above the box", () => {
    expect(SIGN_IN_INTRO).toBe("Sign in for live answers from Ari. You can browse and compare without an account.");
  });
});
