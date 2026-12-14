"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useUser } from "@clerk/nextjs";
import { Camera, Compass, Ellipsis, GitCompare, House, Info, Layers, PanelLeftClose, PanelLeftOpen, Route, ShieldCheck, Signpost, Sparkles, UserRound, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AuthLink } from "@/components/AuthLink";
import { HomeLogo } from "@/components/HomeLogo";
import { PageGuide } from "@/components/PageGuide";
import { ThemeToggle } from "@/components/ThemeToggle";
import { guideFor } from "@/lib/guide";
import { isNavigator } from "@/lib/isNavigator";
import {
  EXTRA_NAV,
  extraNav,
  HOME_ITEM,
  SAMPLE_DATA_LABEL,
  activeKey,
  mobileNav,
  moreActive,
  navItems,
  readSidebarState,
  showShell,
  writeSidebarState,
  type NavItem,
  type SidebarState,
} from "@/lib/appShell";

const ICONS: Record<string, LucideIcon> = {
  home: House,
  browse: Compass,
  compare: GitCompare,
  stack: Layers,
  flyer: Camera, // Flyer Drop v2: Send a flyer
  ask: Sparkles,
  routes: Route,
  about: Info,
  admin: ShieldCheck,
  whatsnext: Signpost,
  creator: UserRound,
};

// U43: a full-width rule between the main items and What's next / Meet the creator (an <hr> is a separator to screen readers).
const DIVIDER = <hr className="my-2 border-border" />;

const ROW =
  "flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm outline-none transition-colors";

function NavList({
  items,
  active,
  collapsed,
  onNavigate,
  rowClass = "",
}: {
  items: NavItem[];
  active: string | null;
  collapsed: boolean;
  onNavigate?: () => void;
  rowClass?: string;
}) {
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item) => {
        const Icon = ICONS[item.key];
        const label = (
          <>
            {/* The story row's ▶ is the icon; screen readers skip it. */}
            {Icon ? <Icon aria-hidden className="size-5 shrink-0" /> : <span aria-hidden className="w-5 shrink-0 text-center">▶</span>}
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
              className={`${ROW} ${rowClass} ${isActive ? "bg-action font-semibold text-action-foreground" : "hover:bg-muted"}`}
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

// One item of the phone bottom nav: icon and label, always both. Active = amber cushion with a dark icon and label.
const TAB =
  "flex min-h-12 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-0.5 py-1 text-sm leading-none transition-colors duration-150";

// The visible chrome. `pathname` is null only in the Suspense fallback, which has no active highlight yet.
// flyerNav: the layout's server-side read of the Flyer Drop participant switches (off unless passed).
export function ShellFrame({ pathname, storyHref = null, children, flyerNav = false }: { pathname: string | null; storyHref?: string | null; children: React.ReactNode; flyerNav?: boolean }) {
  const { isLoaded, user } = useUser();
  const collapsed = useSyncExternalStore(subscribeSidebar, sidebarClosed, () => false);
  // The More sheet is open only on the page it was opened from, so navigating (even Back) closes it.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const moreOpen = openAt !== null && openAt === (pathname ?? "");
  const moreButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  function closeMore() {
    setOpenAt(null);
    moreButton.current?.focus();
  }

  useEffect(() => {
    if (!moreOpen) return;
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenAt(null);
        moreButton.current?.focus();
        return;
      }
      if (e.key !== "Tab") return;
      // Keep Tab inside the open sheet (it is aria-modal): wrap from last to first and back.
      const focusable = document.querySelectorAll<HTMLElement>("#more-sheet a[href], #more-sheet button");
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const inside = document.getElementById("more-sheet")?.contains(document.activeElement);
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
  }, [moreOpen]);

  const isAdmin = isLoaded && isNavigator(user?.publicMetadata);
  const items = navItems(isAdmin, { flyer: flyerNav });
  const phone = mobileNav(isAdmin, { flyer: flyerNav });
  const active = pathname === null ? null : activeKey(pathname);
  const moreIsActive = moreOpen || (pathname !== null && moreActive(pathname));
  const guide = pathname === null ? null : guideFor(pathname); // Round 2: "Show me how" on five pages, by route

  function toggle() {
    const next: SidebarState = collapsed ? "open" : "closed";
    memory = next;
    writeSidebarState(storage(), next);
    window.dispatchEvent(new Event(SIDEBAR_EVENT));
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* The row carries the border, so from md up the header is exactly 3.5rem, matching the sidebar's height calc. */}
      {/* U50: the top bar, sidebar and phone nav wear the landing's midnight colors in both modes (scoped .dark tokens). */}
      <header className="dark relative shrink-0 bg-background text-foreground">
        <div className="flex flex-wrap items-center gap-x-3 border-b px-4 md:h-14 md:flex-nowrap">
          <HomeLogo className="mr-auto h-14" />
          {/* U43: the one Sample data label for every app page. Plain bold words, never a box and never dismissible.
              U51: from md up it sits on the right, beside the Dark/Light switch and Sign in. Phones: it wraps to a slim
              full-width strip under the logo row (order-last, edge to edge). Written once, so the page holds one label.
              A div, not a p, so page tests that read a page header's own line ("header p") never pick it up. */}
          <div className="order-last -mx-4 basis-[calc(100%+2rem)] border-t bg-muted px-4 py-1.5 text-center text-sm leading-5 font-bold text-foreground md:order-none md:mx-0 md:basis-auto md:border-0 md:bg-transparent md:px-0 md:py-0 md:whitespace-nowrap">
            {SAMPLE_DATA_LABEL}
          </div>
          <ThemeToggle />
          <AuthLink className="cursor-pointer rounded-sm px-1 py-3 text-sm text-foreground underline-offset-4 hover:underline" />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Round 2 (Lance, Dec 8): a navy column as tall as the page holds the sticky sidebar. The header scrolls away and the
            sidebar is one header shorter than the screen, so without it the page color showed under the sidebar. */}
        <div data-sidebar-column className="dark hidden shrink-0 border-r bg-background md:block">
          <aside
            aria-label="Sidebar"
            className={`dark hidden shrink-0 flex-col gap-3 overflow-y-auto bg-background p-2 text-foreground md:sticky md:top-0 md:flex md:h-[calc(100dvh-3.5rem)] md:self-start ${collapsed ? "w-16" : "w-56"}`}
          >
            <nav aria-label="Main">
              <NavList items={[HOME_ITEM, ...items]} active={active} collapsed={collapsed} />
              {DIVIDER}
              <NavList items={extraNav(storyHref)} active={active} collapsed={collapsed} />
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
        </div>

        {/* min-w-0 lets wide content (tables, charts) scroll inside its own box instead of stretching the page.
            The bottom padding keeps the last lines of a page clear of the phone bottom nav. `relative` anchors the page guide. */}
        <div className="relative flex min-w-0 flex-1 flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
          {guide && pathname !== null && <PageGuide guide={guide} pathname={pathname} />}
          {children}
        </div>
      </div>

      {/* Phone bottom nav: Explore, Compare, Routes, Ask Ari, More. Only one "Main" nav is visible at a time (this one is
          display:none from md up, the sidebar is display:none below it). */}
      <nav
        aria-label="Main"
        className="dark fixed inset-x-0 bottom-0 z-40 flex items-stretch gap-1 border-t bg-background px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] text-foreground shadow-[0_-4px_12px_-6px_rgb(0_0_0/0.45)] md:hidden"
        data-phone-nav
      >
        {phone.primary.map((item) => {
          const Icon = ICONS[item.key];
          const isActive = active === item.key;
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`${TAB} ${isActive ? "bg-action font-semibold text-action-foreground" : "text-foreground hover:bg-muted"}`}
            >
              <Icon aria-hidden className="size-5 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          ref={moreButton}
          type="button"
          onClick={() => setOpenAt(pathname ?? "")}
          aria-expanded={moreOpen}
          aria-haspopup="dialog"
          aria-controls="more-sheet"
          className={`${TAB} ${moreIsActive ? "bg-action font-semibold text-action-foreground" : "text-foreground hover:bg-muted"}`}
        >
          <Ellipsis aria-hidden className="size-5 shrink-0" />
          <span>More</span>
        </button>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div aria-hidden className="absolute inset-0 bg-black/40 motion-safe:animate-in motion-safe:fade-in" onClick={closeMore} />
          <div
            id="more-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="More"
            className="dark absolute inset-x-0 bottom-0 flex flex-col gap-3 rounded-t-[20px] border-t bg-background p-4 text-foreground pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-lg motion-safe:animate-in motion-safe:slide-in-from-bottom"
          >
            <div className="flex items-center justify-between">
              <span className="px-3 font-heading text-lg font-semibold text-primary">More</span>
              <button
                ref={closeButton}
                type="button"
                onClick={closeMore}
                className="inline-flex size-12 cursor-pointer items-center justify-center rounded-2xl hover:bg-muted"
              >
                <X aria-hidden className="size-5" />
                <span className="sr-only">Close More</span>
              </button>
            </div>
            <nav aria-label="More">
              <NavList items={[HOME_ITEM, ...phone.more]} active={active} collapsed={false} onNavigate={() => setOpenAt(null)} rowClass="h-12" />
              {DIVIDER}
              <NavList items={EXTRA_NAV} active={active} collapsed={false} onNavigate={() => setOpenAt(null)} rowClass="h-12" />
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}

// App pages get the sidebar; the landing page keeps its own header and look. Admin is display-only here:
// /navigator and its actions still check the role on the server.
export function AppShell({ header, storyHref = null, children, flyerNav = false }: { header: React.ReactNode; storyHref?: string | null; children: React.ReactNode; flyerNav?: boolean }) {
  const pathname = usePathname();
  if (!showShell(pathname)) {
    return (
      <>
        {header}
        {children}
      </>
    );
  }
  return (
    <ShellFrame pathname={pathname} storyHref={storyHref} flyerNav={flyerNav}>
      {children}
    </ShellFrame>
  );
}
