import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { Lockup, LOCKUP_COLORS } from "@/components/Lockup";

describe("Lockup colors (brand kit v1)", () => {
  it("dark: cream mark and e, amber route", () => {
    expect(LOCKUP_COLORS.dark).toEqual({ mark: "#F5F1E8", e: "#F5F1E8", route: "#FFBF47" });
  });
  it("light: navy mark and e, deep gold route", () => {
    expect(LOCKUP_COLORS.light).toEqual({ mark: "#08132B", e: "#08132B", route: "#C47A00" });
  });
  it("renders the mark (aria-hidden) plus 'eroute'; light uses navy", () => {
    const html = renderToStaticMarkup(createElement(Lockup, { tone: "light" }));
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("<svg");
    expect(html).toContain('fill="#08132B"');
    expect(html).toContain("color:#C47A00");
    expect(html.replace(/<[^>]*>/g, "")).toBe("eroute");
  });
});
