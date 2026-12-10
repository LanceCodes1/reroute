import { readFileSync } from "node:fs";
import { createElement, type FC, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// Flyer Drop v2 (Lance, Dec 9): "Send a flyer" with a camera icon, right under Build my stack in the sidebar, and in the
// phone's More sheet (never the bottom bar). Only when the participant feature is on; highlighted on /flyer-drop.
vi.mock("@clerk/nextjs", () => ({ useUser: () => ({ isLoaded: true, user: null }) }));
vi.mock("@/components/AuthLink", () => ({ AuthLink: () => null }));
const { navItems, mobileNav, activeKey, moreActive } = await import("@/lib/appShell");
const { ShellFrame } = await import("@/components/AppShell");

const labels = (items: { label: string }[]) => items.map((i) => i.label);
const frame = (pathname: string, flyerNav?: boolean) =>
  renderToStaticMarkup(
    createElement(ShellFrame as FC<{ pathname: string; flyerNav?: boolean; children?: ReactNode }>, { pathname, flyerNav }, createElement("main", null, "page")),
  );
const plain = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
const sidebar = (html: string) => html.slice(html.indexOf('<nav aria-label="Main"'), html.indexOf("</nav>"));
const links = (nav: string) => [...nav.matchAll(/<a [^>]*>([\s\S]*?)<\/a>/g)].map((m) => plain(m[1]));

describe("nav lists with the participant feature on", () => {
  it("1. sidebar: right under Build my stack, to /flyer-drop", () => {
    expect(labels(navItems(false, { flyer: true }))).toEqual(["Browse", "Compare", "Ask Ari", "Build my stack", "Send a flyer", "Sample routes", "About"]);
    expect(labels(navItems(true, { flyer: true })).at(-1)).toBe("Admin");
    expect(navItems(false, { flyer: true }).find((i) => i.key === "flyer")!.href).toBe("/flyer-drop");
  });

  it("2. phone: in the More sheet under Build my stack; the bottom bar is unchanged", () => {
    const on = mobileNav(false, { flyer: true });
    expect(labels(on.more)).toEqual(["Build my stack", "Send a flyer", "About"]);
    expect(labels(on.primary)).toEqual(labels(mobileNav(false).primary));
  });

  it("3. off (the default, or either switch set): no item anywhere", () => {
    for (const opts of [undefined, { flyer: false }]) {
      expect(labels(navItems(false, opts))).not.toContain("Send a flyer");
      expect(labels(mobileNav(false, opts).more)).not.toContain("Send a flyer");
    }
  });

  it("4. highlighted on /flyer-drop (and More is active there on phones); only on that whole path", () => {
    expect(activeKey("/flyer-drop")).toBe("flyer");
    expect(moreActive("/flyer-drop")).toBe(true);
    expect(activeKey("/flyer-dropx")).toBeNull();
  });
});

describe("the frame", () => {
  it("5. on: the sidebar shows Send a flyer under Build my stack, with the camera icon, current on /flyer-drop", () => {
    const nav = sidebar(frame("/flyer-drop", true));
    const l = links(nav);
    expect(l.indexOf("Send a flyer")).toBe(l.indexOf("Build my stack") + 1);
    const item = nav.match(/<a [^>]*href="\/flyer-drop"[^>]*>[\s\S]*?<\/a>/)![0];
    expect(item).toContain('aria-current="page"');
    expect(item).toContain("lucide-camera");
  });

  it("6. off: not in the sidebar", () => {
    expect(links(sidebar(frame("/programs", false)))).not.toContain("Send a flyer");
    expect(links(sidebar(frame("/programs")))).not.toContain("Send a flyer");
  });

  it("7. the layout turns it on from the off switches, for the frame and its loading copy", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(layout).toContain("flyerParticipantsEnabled(");
    expect(layout).toContain("<ShellFrame pathname={null} storyHref={storyHref} flyerNav={flyerNav}>");
    expect(layout).toContain("<AppShell header={<SiteHeader />} storyHref={storyHref} flyerNav={flyerNav}>");
  });
});
