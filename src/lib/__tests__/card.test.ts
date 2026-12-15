import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Card } from "@/components/ui/card";

// Reroute 2.0 card (docs/design/DESIGN-SYSTEM.md, section 4).
const render = (props: Parameters<typeof Card>[0]) => renderToStaticMarkup(createElement(Card, props, "Program"));

describe("Card", () => {
  it("has a 20 px radius, generous padding, a hairline border and a soft shadow", () => {
    const html = render({});
    expect(html).toContain("rounded-[20px]");
    expect(html).toContain("p-5");
    expect(html).toContain("md:p-6");
    expect(html).toContain("border");
    expect(html).toContain("shadow-[var(--shadow-card)]");
    expect(html).toContain("bg-card");
  });

  it("an unselected card has no checkmark and no 'Selected' text", () => {
    const html = render({});
    expect(html).not.toContain("Selected");
    expect(html).not.toContain("<svg");
  });

  it("a selected card gets a 2 px outline AND a checkmark AND the word 'Selected' (never color alone)", () => {
    const html = render({ selected: true });
    expect(html).toContain("ring-2");
    // Lance approved: selected look is teal (Dec 14, select-style). Was "ring-focus" (the near-black ring).
    expect(html).toContain("ring-selected");
    expect(html).toContain("selected-fill");
    expect(html).toContain("<svg"); // the checkmark
    expect(html).toContain('class="sr-only">Selected');
    expect(html).toContain('data-selected="true"');
  });

  it("renders the element asked for (article, li) and passes extra classes through", () => {
    const html = render({ as: "article", className: "extra" });
    expect(html.startsWith("<article")).toBe(true);
    expect(html).toContain("extra");
  });

  it("the checkmark is decorative for screen readers", () => {
    expect(render({ selected: true })).toContain('aria-hidden="true"');
  });
});
