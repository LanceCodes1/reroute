import { ABOUT_HREF, EXAMPLE_COMPARE_HREF, ROUTES_HREF } from "@/lib/siteLinks";

export type NavItem = { key: string; label: string; href: string; admin?: boolean };
export type SidebarState = "open" | "closed";

export const SIDEBAR_STORAGE_KEY = "reroute.sidebar";

// The landing page keeps its own look; every other page gets the shell.
export function showShell(pathname: string): boolean {
  return pathname !== "/";
}

// Admin is shown only to admins. This is display only: /navigator re-checks the role on the server.
export function navItems(isAdmin: boolean): NavItem[] {
  const items: NavItem[] = [
    { key: "browse", label: "Browse", href: "/programs" },
    { key: "compare", label: "Compare", href: EXAMPLE_COMPARE_HREF },
    { key: "stack", label: "Build my stack", href: "/stack" },
    { key: "ask", label: "Ask Ari", href: EXAMPLE_COMPARE_HREF }, // Ari lives inside Compare
    { key: "routes", label: "Sample routes", href: ROUTES_HREF },
    { key: "about", label: "About", href: ABOUT_HREF },
  ];
  if (isAdmin) items.push({ key: "admin", label: "Admin", href: "/navigator", admin: true });
  return items;
}

const SECTIONS: [prefix: string, key: string][] = [
  ["/programs", "browse"],
  ["/compare", "compare"],
  ["/stack", "stack"],
  ["/routes", "routes"],
  ["/about", "about"],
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
