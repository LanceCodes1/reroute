import { describe, expect, it } from "vitest";
import { buttonVariants } from "@/components/ui/button";

// Reroute 2.0 buttons (docs/design/DESIGN-SYSTEM.md, section 3). Class-string checks: they guard the sizes and the rules
// that matter (amber fill with a dark label, flat disabled, 3:1 edge), not the exact look.
describe("buttonVariants", () => {
  const primary = buttonVariants();

  it("the primary button is the amber action fill with a dark label, never white", () => {
    expect(primary).toContain("bg-action");
    expect(primary).toContain("text-action-foreground");
    expect(primary).not.toMatch(/text-white|text-primary-foreground/);
  });

  it("primary lifts on hover and compresses on press (transform and shadow only)", () => {
    expect(primary).toContain("hover:-translate-y-0.5");
    expect(primary).toContain("active:scale-[0.98]");
    expect(primary).toContain("active:translate-y-0");
    expect(primary).toMatch(/shadow-\[var\(--shadow-button\)\]/);
  });

  it("every button animates in 150 ms or less", () => {
    expect(primary).toContain("duration-150");
    for (const variant of ["outline", "secondary", "ghost", "destructive", "link"] as const) {
      expect(buttonVariants({ variant }), variant).toContain("duration-150");
    }
  });

  it("under Reduce Motion the primary button does not lift or compress", () => {
    expect(primary).toContain("motion-reduce:hover:translate-y-0");
    expect(primary).toContain("motion-reduce:active:scale-100");
  });

  it("disabled is flat: no shadow, no lift, no press", () => {
    expect(primary).toContain("disabled:pointer-events-none");
    expect(primary).toContain("disabled:shadow-none");
    expect(primary).toContain("disabled:translate-y-0");
    expect(primary).toContain("disabled:scale-100");
  });

  it("has a 52 px action size, and a 56 px (mobile) action-lg size, both with a 16 px radius", () => {
    const a = buttonVariants({ size: "action" });
    expect(a).toContain("h-[52px]");
    expect(a).toContain("rounded-[16px]");
    const lg = buttonVariants({ size: "action-lg" });
    expect(lg).toContain("h-14");
    expect(lg).toContain("md:h-[52px]");
    expect(lg).toContain("rounded-[16px]");
  });

  it("has a 48 px icon button", () => {
    expect(buttonVariants({ size: "icon-action" })).toContain("size-12");
  });

  it("keeps the existing sizes, so dense screens like Admin do not change", () => {
    expect(buttonVariants({ size: "default" })).toContain("h-8");
    expect(buttonVariants({ size: "lg" })).toContain("h-9");
    expect(buttonVariants({ size: "sm" })).toContain("h-7");
  });

  it("the secondary-looking outline button has a 3:1 edge, not a hairline", () => {
    const outline = buttonVariants({ variant: "outline" });
    expect(outline).toContain("border-edge");
    expect(outline).not.toContain("border-border");
  });

  it("only the outline button has a visible border: no other variant, and not the base, may force a transparent border onto it", () => {
    // The base used to say border-transparent, which beat border-edge in the stylesheet: outline buttons had no border.
    expect(buttonVariants({ variant: "outline" })).not.toContain("border-transparent");
    for (const variant of ["default", "secondary", "ghost", "destructive", "link"] as const) {
      expect(buttonVariants({ variant }), variant).toContain("border-transparent");
    }
  });

  it("the old press nudge is not applied to the primary button (it has its own press)", () => {
    expect(primary).not.toContain("translate-y-px");
  });
});
