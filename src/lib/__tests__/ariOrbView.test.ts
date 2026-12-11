import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Ari orb: what the orb renders before anyone touches it, and the motion rules in its stylesheet. Opening, closing and focus
// are checked in the browser (e2e/ari-orb.spec.ts). Next's router and the server action are stand-ins.
const h = vi.hoisted(() => ({ path: "/programs" }));
vi.mock("next/navigation", () => ({ usePathname: () => h.path }));
vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ getToken: async () => null }) }));
vi.mock("@/app/ari-orb/actions", () => ({ ariOrbPrograms: async () => ({ kind: "unavailable" }) }));
vi.mock("@/components/AskAriPanel", () => ({ AskAriPanel: () => null }));

import { AriOrb } from "@/components/AriOrb";
import { AriOrbMount } from "@/components/AriOrbMount";

const render = (path: string) => {
  h.path = path;
  return renderToStaticMarkup(createElement(AriOrb));
};
beforeEach(() => {
  delete process.env.ARI_ORB_DISABLED;
});

describe("the orb at rest", () => {
  it("1. one button named Ask Ari that opens a dialog, closed at first, with nothing of the panel or the greeting in the page", () => {
    const html = render("/programs");
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toMatch(/<button[^>]*aria-haspopup="dialog"[^>]*aria-expanded="false"[^>]*aria-controls="ari-orb-panel"/);
    expect(html).toMatch(/Ask Ari<\/span><\/button>/);
    expect(html).not.toContain('role="dialog"');
    expect(html).not.toContain("walk you through");
    expect(html).not.toContain("Sample data"); // built on first open
  });

  it("2. the icon is decoration (the name comes from the text)", () => {
    expect(render("/programs")).toMatch(/<svg[^>]*aria-hidden="true"/);
  });

  it("3. app pages sit above the phone bottom nav; the landing page (no bottom nav) doesn't", () => {
    expect(render("/programs")).toMatch(/class="ari-orb"[^>]*data-frame="true"/);
    expect(render("/")).toMatch(/class="ari-orb dark"[^>]*data-frame="false"/);
  });

  it("4. nothing at all on /ari, /sign-in and /navigator/*", () => {
    for (const p of ["/ari", "/sign-in", "/sign-in/factor-one", "/navigator", "/navigator/programs/new"]) expect(render(p), p).toBe("");
  });

  it("5. the orb bobs (a class), and it is violet", () => {
    const html = render("/routes");
    expect(html).toContain("ari-orb-bob");
    expect(html).toMatch(/bg-\[#6d5bd0\]/);
  });
});

describe("off switch", () => {
  it("6. ARI_ORB_DISABLED=1: the mount renders nothing; otherwise it renders the orb", () => {
    h.path = "/programs";
    process.env.ARI_ORB_DISABLED = "1";
    expect(renderToStaticMarkup(createElement(AriOrbMount))).toBe("");
    delete process.env.ARI_ORB_DISABLED;
    expect(renderToStaticMarkup(createElement(AriOrbMount))).toContain("ari-orb");
  });

  it("7. the layout mounts it with one import and one line", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(layout.split("\n").filter((l) => l.includes("AriOrbMount"))).toHaveLength(2);
  });
});

describe("Reduce Motion", () => {
  const css = readFileSync("src/components/AriOrb.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  // Everything outside "@media (prefers-reduced-motion: no-preference) { … }".
  const outside = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{(?:[^{}]|\{[^{}]*\})*\}/g, "");

  it("8. the bob, the greeting's fade and the genie's transitions exist only when the person has not asked for less motion", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\)[\s\S]*animation: ari-orb-bob/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\)[\s\S]*transition:/);
    expect(outside).not.toMatch(/animation\s*:/);
    expect(outside).not.toMatch(/transition\s*:/);
  });
});
