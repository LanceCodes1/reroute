"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useUser } from "@clerk/nextjs";
import { Compass, GitCompare, Info, Layers, Menu, PanelLeftClose, PanelLeftOpen, Route, ShieldCheck, Sparkles, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AuthLink } from "@/components/AuthLink";
import { isNavigator } from "@/lib/isNavigator";
import {
  activeKey,
  navItems,
  readSidebarState,
  showShell,
  writeSidebarState,
  type NavItem,
  type SidebarState,
} from "@/lib/appShell";

const ICONS: Record<string, LucideIcon> = {
  browse: Compass,
  compare: GitCompare,
  stack: Layers,
  ask: Sparkles,
  routes: Route,
  about: Info,
  admin: ShieldCheck,
};

const ROW =
  "flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring";

function NavList({
  items,
  active,
  collapsed,
  onNavigate,
}: {
  items: NavItem[];
  active: string | null;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item) => {
        const Icon = ICONS[item.key];
        const label = (
          <>
            <Icon aria-hidden className="size-5 shrink-0" />
            <span className={collapsed ? "sr-only" : undefined}>{item.label}</span>
          </>
        );
        const isActive = active === item.key;
        return (
          <li key={item.key}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={isActive ? "page" : undefined}
              title={collapsed ? item.label : undefined}
              className={`${ROW} hover:bg-muted ${isActive ? "bg-muted font-medium" : ""}`}
            >
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

// Sidebar state lives in localStorage; useSyncExternalStore keeps server and first client render equal ("open").
// If storage is blocked, `memory` still lets the toggle work for this visit.
const SIDEBAR_EVENT = "reroute:sidebar";
let memory: SidebarState | null = null;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
function subscribeSidebar(notify: () => void) {
  const onStorage = () => {
    memory = null; // another tab changed it: trust storage again
    notify();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(SIDEBAR_EVENT, notify);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(SIDEBAR_EVENT, notify);
  };
}
const sidebarClosed = () => (memory ?? readSidebarState(storage())) === "closed";

// The visible chrome. `pathname` is null only in the Suspense fallback, which has no active highlight yet.
export function ShellFrame({ pathname, children }: { pathname: string | null; children: React.ReactNode }) {
  const { isLoaded, user } = useUser();
  const collapsed = useSyncExternalStore(subscribeSidebar, sidebarClosed, () => false);
  // The mobile menu is open only on the page it was opened from, so navigating (even Back) closes it.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const menuOpen = openAt !== null && openAt === (pathname ?? "");
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  function closeMenu() {
    setOpenAt(null);
    menuButton.current?.focus();
  }

  useEffect(() => {
    if (!menuOpen) return;
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenAt(null);
        menuButton.current?.focus();
        return;
      }
      if (e.key !== "Tab") return;
      // Keep Tab inside the open menu (it is aria-modal): wrap from last to first and back.
      const focusable = document.querySelectorAll<HTMLElement>("#mobile-menu a[href], #mobile-menu button");
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const inside = document.getElementById("mobile-menu")?.contains(document.activeElement);
      if (!inside || (e.shiftKey && document.activeElement === first)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const items = navItems(isLoaded && isNavigator(user?.publicMetadata));
  const active = pathname === null ? null : activeKey(pathname);

  function toggle() {
    const next: SidebarState = collapsed ? "open" : "closed";
    memory = next;
    writeSidebarState(storage(), next);
    window.dispatchEvent(new Event(SIDEBAR_EVENT));
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-background px-4">
        <button
          ref={menuButton}
          type="button"
          onClick={() => setOpenAt(pathname ?? "")}
          aria-expanded={menuOpen}
          className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring md:hidden"
        >
          <Menu aria-hidden className="size-5" />
          Menu
        </button>
        <Link href="/" className="mr-auto rounded-sm font-heading text-xl font-semibold text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Reroute
        </Link>
        <AuthLink className="cursor-pointer rounded-sm px-1 py-3 text-sm text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring" />
      </header>

      <div className="flex min-h-0 flex-1">
        <aside
          aria-label="Sidebar"
          className={`hidden shrink-0 flex-col gap-3 overflow-y-auto border-r bg-background p-2 md:sticky md:top-0 md:flex md:h-[calc(100dvh-3.5rem)] md:self-start ${collapsed ? "w-16" : "w-56"}`}
        >
          <nav aria-label="Main">
            <NavList items={items} active={active} collapsed={collapsed} />
          </nav>
          <button
            type="button"
            onClick={toggle}
            aria-expanded={!collapsed}
            title="Sidebar"
            className={`${ROW} mt-auto cursor-pointer text-muted-foreground hover:bg-muted`}
          >
            {/* Fixed name; aria-expanded carries the state, so screen readers don't hear it twice. */}
            {collapsed ? <PanelLeftOpen aria-hidden className="size-5" /> : <PanelLeftClose aria-hidden className="size-5" />}
            <span className={collapsed ? "sr-only" : undefined}>Sidebar</span>
          </button>
        </aside>

        {/* min-w-0 lets wide content (tables, charts) scroll inside its own box instead of stretching the page. */}
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div aria-hidden className="absolute inset-0 bg-black/40 motion-safe:animate-in motion-safe:fade-in" onClick={closeMenu} />
          <div
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="absolute inset-y-0 left-0 flex w-64 max-w-[80vw] flex-col gap-3 border-r bg-background p-3 shadow-lg motion-safe:animate-in motion-safe:slide-in-from-left"
          >
            <div className="flex items-center justify-between">
              <span className="px-3 font-heading text-lg font-semibold text-primary">Reroute</span>
              <button
                ref={closeButton}
                type="button"
                onClick={closeMenu}
                className="inline-flex size-11 cursor-pointer items-center justify-center rounded-lg outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X aria-hidden className="size-5" />
                <span className="sr-only">Close menu</span>
              </button>
            </div>
            <nav aria-label="Main">
              <NavList items={items} active={active} collapsed={false} onNavigate={() => setOpenAt(null)} />
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}

// App pages get the sidebar; the landing page keeps its own header and look. Admin is display-only here:
// /navigator and its actions still check the role on the server.
export function AppShell({ header, children }: { header: React.ReactNode; children: React.ReactNode }) {
  const pathname = usePathname();
  if (!showShell(pathname)) {
    return (
      <>
        {header}
        {children}
      </>
    );
  }
  return <ShellFrame pathname={pathname}>{children}</ShellFrame>;
}
