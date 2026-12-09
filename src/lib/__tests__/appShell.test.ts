import { describe, expect, it } from "vitest";
import { DEMO_TRIO, SEED_PROGRAMS } from "@/data/seedData";
import { ABOUT_HREF, EXAMPLE_COMPARE_HREF, ROUTES_HREF } from "@/lib/siteLinks";
import {
  EXTRA_NAV,
  HOME_ITEM,
  SIDEBAR_STORAGE_KEY,
  activeKey,
  mobileNav,
  moreActive,
  navItems,
  readSidebarState,
  showShell,
  writeSidebarState,
} from "@/lib/appShell";

describe("showShell", () => {
  it("hides the shell on the landing page only", () => {
    expect(showShell("/")).toBe(false);
    expect(showShell("/about")).toBe(true); // About sits inside the shell
    for (const p of ["/programs", "/programs/prog-x", "/compare", "/routes", "/navigator", "/navigator/programs/new", "/sign-in"]) {
      expect(showShell(p), p).toBe(true);
    }
  });

  it("treats a missing pathname as an app page", () => {
    expect(showShell("")).toBe(true);
  });
});

describe("navItems", () => {
  const labels = (admin: boolean) => navItems(admin).map((i) => i.label);

  // Changed Dec 6, 2026: new nav item (Lance approved Dec 6). "Build my stack" sits right after Compare.
  // Merged with C4's About item (after Sample routes) when main came in: both approved placements, no assertion dropped.
  // Changed Dec 8, 2026 (U43, Lance approved nav-list changes): Ask Ari moves right under Compare. Same items, same checks.
  it("lists Browse, Compare, Ask Ari, Build my stack, Sample routes, About for everyone", () => {
    expect(labels(false)).toEqual(["Browse", "Compare", "Ask Ari", "Build my stack", "Sample routes", "About"]);
  });

  it("adds Admin last, only for admins", () => {
    expect(labels(true)).toEqual(["Browse", "Compare", "Ask Ari", "Build my stack", "Sample routes", "About", "Admin"]);
    expect(labels(false)).not.toContain("Admin");
  });

  it("points Compare at the example comparison, Ask Ari at /ari, Browse at /programs, Admin at /navigator", () => {
    const by = Object.fromEntries(navItems(true).map((i) => [i.key, i.href]));
    expect(by.browse).toBe("/programs");
    expect(by.compare).toBe(EXAMPLE_COMPARE_HREF);
    expect(by.ask).toBe("/ari"); // U39 (Lance approved): Ask Ari has its own page
    expect(by.admin).toBe("/navigator");
    expect(by.stack).toBe("/stack");
  });

  it("points About at /about", () => {
    expect(navItems(false).find((i) => i.key === "about")!.href).toBe(ABOUT_HREF);
    expect(ABOUT_HREF).toBe("/about");
  });

  it("points Sample routes at /routes, and every item is a live link", () => {
    expect(navItems(false).find((i) => i.key === "routes")!.href).toBe(ROUTES_HREF);
    expect(ROUTES_HREF).toBe("/routes");
    for (const item of navItems(true)) expect(typeof item.href, item.label).toBe("string");
  });
});

describe("activeKey", () => {
  it("matches the section for a path and its children", () => {
    expect(activeKey("/programs")).toBe("browse");
    expect(activeKey("/programs/prog-cashout-crew")).toBe("browse");
    expect(activeKey("/compare")).toBe("compare");
    expect(activeKey("/routes")).toBe("routes");
    expect(activeKey("/stack")).toBe("stack");
    expect(activeKey("/about")).toBe("about");
    expect(activeKey("/navigator")).toBe("admin");
    expect(activeKey("/navigator/programs/new")).toBe("admin");
  });

  // Added Dec 8, 2026 (U43): What's next and Meet the creator get their own highlight; the creator page is no longer "About".
  it("matches What's next and Meet the creator on their own pages and children", () => {
    expect(activeKey("/whats-next")).toBe("whatsnext");
    expect(activeKey("/whats-next/flyer-drop")).toBe("whatsnext");
    expect(activeKey("/about/creator")).toBe("creator");
    expect(activeKey("/about")).toBe("about");
    expect(activeKey("/whats-nextx")).toBeNull();
    expect(activeKey("/about/creatorx")).toBe("about"); // still under /about, not the creator page
  });

  it("is null elsewhere and does not match on a shared prefix", () => {
    expect(activeKey("/")).toBeNull();
    expect(activeKey("/routesx")).toBeNull();
    expect(activeKey("/stackx")).toBeNull();
    expect(activeKey("/aboutx")).toBeNull();
    expect(activeKey("/programsx")).toBeNull();
    expect(activeKey("/navigators")).toBeNull();
  });
});

describe("sidebar state storage", () => {
  const store = (initial: Record<string, string> = {}) => {
    const data = { ...initial };
    return { data, getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
  };
  const throwing = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  };

  it("defaults to open when nothing is stored", () => {
    expect(readSidebarState(store())).toBe("open");
  });

  it("reads back closed and open", () => {
    expect(readSidebarState(store({ [SIDEBAR_STORAGE_KEY]: "closed" }))).toBe("closed");
    expect(readSidebarState(store({ [SIDEBAR_STORAGE_KEY]: "open" }))).toBe("open");
  });

  it("falls back to open for unknown stored values", () => {
    for (const v of ["", "CLOSED", "collapsed", "1", "null"]) {
      expect(readSidebarState(store({ [SIDEBAR_STORAGE_KEY]: v })), v).toBe("open");
    }
  });

  it("falls back to open when storage is missing or throws", () => {
    expect(readSidebarState(null)).toBe("open");
    expect(readSidebarState(throwing)).toBe("open");
  });

  it("writes the state, and never throws when storage is missing or blocked", () => {
    const s = store();
    writeSidebarState(s, "closed");
    expect(s.data[SIDEBAR_STORAGE_KEY]).toBe("closed");
    expect(() => writeSidebarState(null, "closed")).not.toThrow();
    expect(() => writeSidebarState(throwing, "closed")).not.toThrow();
  });
});

describe("example comparison link", () => {
  it("points at the demo trio, in order", () => {
    const ids = new URL(EXAMPLE_COMPARE_HREF, "http://x").searchParams.get("ids")!.split(",");
    expect(ids).toEqual(DEMO_TRIO);
    expect(ids).toEqual(["prog-cashout-crew", "prog-night-aide", "prog-peer-support"]);
  });

  it("uses programs that exist and are active in the seed", () => {
    const ids = new URL(EXAMPLE_COMPARE_HREF, "http://x").searchParams.get("ids")!.split(",");
    for (const id of ids) expect(SEED_PROGRAMS.find((p) => p.id === id)?.status, id).toBe("active");
  });
});

// Added Dec 6, 2026, reason: bottom nav + More (Lance approved Dec 6). No existing assertion changed: the desktop sidebar
// keeps its own labels (Browse, Sample routes, ...); the phone bottom nav has its own short labels.
describe("mobileNav (phone bottom nav)", () => {
  const labels = (items: { label: string }[]) => items.map((i) => i.label);

  it("shows Explore, Compare, Routes, Ask Ari, then More's items", () => {
    expect(labels(mobileNav(false).primary)).toEqual(["Explore", "Compare", "Routes", "Ask Ari"]);
    expect(labels(mobileNav(false).more)).toEqual(["Build my stack", "About"]);
  });

  it("adds Admin to More last, only for admins", () => {
    expect(labels(mobileNav(true).more)).toEqual(["Build my stack", "About", "Admin"]);
    expect(labels(mobileNav(false).more)).not.toContain("Admin");
    expect(labels(mobileNav(false).primary)).not.toContain("Admin");
  });

  it("points at the same places as the sidebar", () => {
    const by = Object.fromEntries([...mobileNav(true).primary, ...mobileNav(true).more].map((i) => [i.key, i.href]));
    expect(by.browse).toBe("/programs");
    expect(by.compare).toBe(EXAMPLE_COMPARE_HREF);
    expect(by.ask).toBe("/ari"); // U39 (Lance approved): Ask Ari has its own page
    expect(by.routes).toBe(ROUTES_HREF);
    expect(by.stack).toBe("/stack");
    expect(by.about).toBe(ABOUT_HREF);
    expect(by.admin).toBe("/navigator");
  });

  it("uses the same keys as the sidebar, so the active highlight is shared", () => {
    const sidebarKeys = new Set(navItems(true).map((i) => i.key));
    for (const item of [...mobileNav(true).primary, ...mobileNav(true).more]) expect(sidebarKeys.has(item.key), item.key).toBe(true);
  });

  // Changed Dec 8, 2026 (U43): What's next and Meet the creator live in More too, so More is active there as well.
  it("More is the active item on Build my stack, About, Admin, What's next and Meet the creator pages only", () => {
    for (const p of ["/stack", "/about", "/navigator", "/navigator/programs/new", "/whats-next", "/about/creator"]) {
      expect(moreActive(p), p).toBe(true);
    }
    for (const p of ["/", "/programs", "/programs/prog-x", "/compare", "/routes", "/stackx", "/aboutx", "/sign-in"]) {
      expect(moreActive(p), p).toBe(false);
    }
  });
});

// Added Dec 8, 2026 (U43, Lance): after Admin (or last, for non-admins) a divider, then What's next and Meet the creator,
// in both the sidebar and the phone's More sheet. The main lists above are unchanged by this.
describe("EXTRA_NAV (after the divider)", () => {
  it("is What's next, then Meet the creator, pointing at their pages", () => {
    expect(EXTRA_NAV.map((i) => [i.label, i.href])).toEqual([
      ["What's next", "/whats-next"],
      ["Meet the creator", "/about/creator"],
    ]);
  });

  it("uses keys activeKey returns, and none shared with the main lists or Home", () => {
    for (const item of EXTRA_NAV) expect(activeKey(item.href), item.label).toBe(item.key);
    const mainKeys = new Set([...navItems(true), ...mobileNav(true).primary, ...mobileNav(true).more, HOME_ITEM].map((i) => i.key));
    for (const item of EXTRA_NAV) expect(mainKeys.has(item.key), item.key).toBe(false);
  });

  it("is never admin-only", () => {
    for (const item of EXTRA_NAV) expect(item.admin, item.label).toBeFalsy();
  });
});
