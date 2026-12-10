import { ARI_PAGE_HREF } from "@/lib/ariPage";
import { ABOUT_HREF, CREATOR_HREF, EXAMPLE_COMPARE_HREF, ROUTES_HREF, WHATS_NEXT_HREF } from "@/lib/siteLinks";

export type NavItem = { key: string; label: string; href: string; admin?: boolean };
export type SidebarState = "open" | "closed";

export const SIDEBAR_STORAGE_KEY = "reroute.sidebar";

// U43 (Lance, Dec 8): shown once, in the app header, on every app page. Pages don't repeat it.
export const SAMPLE_DATA_LABEL = "Sample data, not real opportunities.";

// The landing page keeps its own look; every other page gets the shell.
export function showShell(pathname: string): boolean {
  return pathname !== "/";
}

// U37 (Lance approved): Home, drawn first in the sidebar and first in the phone's More sheet. Its own item, so the
// existing lists (and their tests) are unchanged.
export const HOME_ITEM: NavItem = { key: "home", label: "Home", href: "/" };

// Flyer Drop v2 (Lance, Dec 9): the participant page. Shown only when the feature is on (the layout reads the off
// switches on the server and passes { flyer }); off by default, so a missing flag hides it.
export const FLYER_ITEM: NavItem = { key: "flyer", label: "Send a flyer", href: "/flyer-drop" };
export type NavOptions = { flyer?: boolean };

// Admin is shown only to admins. This is display only: /navigator re-checks the role on the server.
export function navItems(isAdmin: boolean, opts: NavOptions = {}): NavItem[] {
  const items: NavItem[] = [
    { key: "browse", label: "Browse", href: "/programs" },
    { key: "compare", label: "Compare", href: EXAMPLE_COMPARE_HREF },
    { key: "ask", label: "Ask Ari", href: ARI_PAGE_HREF }, // U39: Ari has its own page; U43: right under Compare
    { key: "stack", label: "Build my stack", href: "/stack" },
    ...(opts.flyer ? [FLYER_ITEM] : []), // right under Build my stack
    { key: "routes", label: "Sample routes", href: ROUTES_HREF },
    { key: "about", label: "About", href: ABOUT_HREF },
  ];
  if (isAdmin) items.push({ key: "admin", label: "Admin", href: "/navigator", admin: true });
  return items;
}

// Phone bottom nav (Lance, Dec 6): Explore, Compare, Routes, Ask Ari, and a More button holding Build my stack, About and
// (admins only, display only) Admin. Keys match navItems, so the active highlight is shared with the sidebar.
export function mobileNav(isAdmin: boolean, opts: NavOptions = {}): { primary: NavItem[]; more: NavItem[] } {
  const primary: NavItem[] = [
    { key: "browse", label: "Explore", href: "/programs" },
    { key: "compare", label: "Compare", href: EXAMPLE_COMPARE_HREF },
    { key: "routes", label: "Routes", href: ROUTES_HREF },
    { key: "ask", label: "Ask Ari", href: ARI_PAGE_HREF }, // U39: Ari has its own page
  ];
  const more: NavItem[] = [
    { key: "stack", label: "Build my stack", href: "/stack" },
    ...(opts.flyer ? [FLYER_ITEM] : []), // in More, never the bottom bar
    { key: "about", label: "About", href: ABOUT_HREF },
  ];
  if (isAdmin) more.push({ key: "admin", label: "Admin", href: "/navigator", admin: true });
  return { primary, more };
}

// U43: drawn after a divider, below Admin (or last, for non-admins), in both the sidebar and the phone's More sheet.
export const EXTRA_NAV: NavItem[] = [
  { key: "whatsnext", label: "What's next", href: WHATS_NEXT_HREF },
  { key: "creator", label: "Meet the creator", href: CREATOR_HREF },
];

// Round 3: "Watch the story" sits between What's next and Meet the creator, only when a story video is set (storyHref non-null).
export function extraNav(storyHref: string | null): NavItem[] {
  if (!storyHref) return EXTRA_NAV;
  const [whatsNext, ...rest] = EXTRA_NAV;
  return [whatsNext, { key: "story", label: "Watch the story", href: storyHref }, ...rest];
}

// First match wins, so the creator page is checked before the rest of /about.
const SECTIONS: [prefix: string, key: string][] = [
  ["/programs", "browse"],
  ["/compare", "compare"],
  ["/ari", "ask"],
  ["/stack", "stack"],
  ["/flyer-drop", "flyer"],
  ["/routes", "routes"],
  [CREATOR_HREF, "creator"],
  ["/about", "about"],
  [WHATS_NEXT_HREF, "whatsnext"],
  ["/navigator", "admin"],
];

// Matches a section only on a whole path segment, so "/programsx" is not "/programs".
export function activeKey(pathname: string): string | null {
  for (const [prefix, key] of SECTIONS) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return key;
  }
  return null;
}

// Storage can be missing or blocked (private mode); anything unexpected means "open".
export function readSidebarState(storage: Pick<Storage, "getItem"> | null): SidebarState {
  try {
    return storage?.getItem(SIDEBAR_STORAGE_KEY) === "closed" ? "closed" : "open";
  } catch {
    return "open";
  }
}

export function writeSidebarState(storage: Pick<Storage, "setItem"> | null, state: SidebarState): void {
  try {
    storage?.setItem(SIDEBAR_STORAGE_KEY, state);
  } catch {
    // Not remembering is fine; the sidebar still works.
  }
}

const MORE_KEYS = new Set(["stack", "flyer", "about", "admin", "whatsnext", "creator"]);

// More is the highlighted bottom-nav item while you are on one of the pages inside it.
export function moreActive(pathname: string): boolean {
  const key = activeKey(pathname);
  return key !== null && MORE_KEYS.has(key);
}
