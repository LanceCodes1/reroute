"use client";

import "@/components/AriOrb.css";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useAuth } from "@clerk/nextjs";
import { Sparkles, X } from "lucide-react";
import { ariOrbPrograms, type OrbPrograms } from "@/app/ari-orb/actions";
import { AskAriPanel } from "@/components/AskAriPanel";
import { ariHref, ARI_INTRO_LINE } from "@/lib/ariPage";
import { GREETING, candidateIds, compareBarShowing, markGreeted, orbHiddenOn, orbReturnTo, shouldGreet } from "@/lib/ariOrb";
import { PICKS_STORAGE_KEY, parsePicks } from "@/lib/comparePick";
import { SAMPLE_DATA_LABEL } from "@/lib/appShell";
import { refreshSession } from "@/lib/sessionRefresh";

// The Ari orb: a small violet button on every screen that opens a panel with the EXISTING Ask Ari (AskAriPanel and
// askAriAction, unchanged: same checks, same fallback). Nothing here computes or says anything about programs.
const GREETING_DELAY_MS = 2_000;
const GREETING_SHOW_MS = 8_000;
const COMPARE_BAR_LIFT = "4.9rem"; // the Compare bar's height (76 px + its border), so the orb rides above it

// This tab's picks (ids only), read the way the Compare bar does. The orb is outside the page that owns the picks provider.
const PICKS_EVENT = "reroute:compare-picks";
function subscribePicks(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(PICKS_EVENT, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(PICKS_EVENT, notify);
  };
}
function readPicks(): string | null {
  try {
    return window.sessionStorage.getItem(PICKS_STORAGE_KEY);
  } catch {
    return null;
  }
}

// The phone More sheet and the page guide are overlays of the app frame (their code is not ours): while one is open the orb steps aside.
const OVERLAYS = '#more-sheet, [role="dialog"][id$="-steps"]';
function useOverlayOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const check = () => setOpen(document.querySelector(OVERLAYS) !== null);
    check();
    const watcher = new MutationObserver(check);
    watcher.observe(document.body, { childList: true, subtree: true });
    return () => watcher.disconnect();
  }, []);
  return open;
}

export function AriOrb() {
  const pathname = usePathname();
  const { getToken } = useAuth();
  const hidden = orbHiddenOn(pathname);
  const overlayOpen = useOverlayOpen();
  const picksRaw = useSyncExternalStore(subscribePicks, readPicks, () => null);
  const pickCount = parsePicks(picksRaw).length;

  const [open, setOpen] = useState(false);
  const [everOpened, setEverOpened] = useState(false); // the panel is built on first open, then kept (answers survive a close)
  const [greeting, setGreeting] = useState(false);
  const [data, setData] = useState<{ key: string; value: OrbPrograms } | null>(null);
  const [returnTo, setReturnTo] = useState("/");
  const orb = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const wantKey = useRef<string | null>(null); // null until the first open: "no ids" is a real key (the example trio)

  // One short greeting per visit, landing page only.
  useEffect(() => {
    if (hidden) return;
    let storage: Storage | null = null;
    try {
      storage = window.sessionStorage;
    } catch {
      storage = null;
    }
    if (!shouldGreet(pathname, storage)) return;
    let hideTimer: ReturnType<typeof setTimeout>;
    const showTimer = setTimeout(() => {
      markGreeted(storage);
      setGreeting(true);
      hideTimer = setTimeout(() => setGreeting(false), GREETING_SHOW_MS);
    }, GREETING_DELAY_MS);
    return () => {
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
      setGreeting(false);
    };
  }, [pathname, hidden]);

  const openPanel = useCallback(() => {
    const picks = readPicks();
    const ids = candidateIds({ pathname, search: window.location.search, picksRaw: picks });
    const key = ids.join(",");
    setReturnTo(orbReturnTo(window.location)); // sign-in comes back to this page, with its ids
    setGreeting(false);
    setEverOpened(true);
    setOpen(true);
    if (wantKey.current !== key || data?.value.kind === "unavailable") {
      wantKey.current = key;
      setData(null); // never show the old programs (or a live Ask form for them) while the new ones load
      const done = (value: OrbPrograms) => {
        if (wantKey.current === key) setData({ key, value });
      };
      ariOrbPrograms(ids).then(done, () => done({ kind: "unavailable" }));
    }
  }, [pathname, data]);

  const closePanel = useCallback(() => {
    setOpen(false);
    orb.current?.focus(); // focus goes back to the orb
  }, []);

  // The genie grows out of the orb: point the panel's origin at the orb's center.
  useLayoutEffect(() => {
    if (!open || !orb.current || !panel.current) return;
    const o = orb.current.getBoundingClientRect();
    const p = panel.current.getBoundingClientRect();
    panel.current.style.setProperty("--orb-ox", `${o.left + o.width / 2 - p.left}px`);
    panel.current.style.setProperty("--orb-oy", `${o.top + o.height / 2 - p.top}px`);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closePanel();
        return;
      }
      if (e.key !== "Tab" || !panel.current) return;
      // The panel is modal: keep Tab inside it, wrapping from last to first and back.
      const focusable = [...panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])')].filter(
        (el) => el.offsetParent !== null,
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (!panel.current.contains(active) || (e.shiftKey && active === first)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, closePanel]);

  // Leaving the page closes the panel (a new page is a new moment); a hidden orb never keeps a panel open.
  const [openAt, setOpenAt] = useState(pathname);
  if (openAt !== pathname) {
    setOpenAt(pathname);
    if (open) setOpen(false);
  }

  if (hidden) return null;
  const framed = pathname !== "/"; // the landing page has its own bar and no bottom nav
  const lift = compareBarShowing(pathname, pickCount) ? COMPARE_BAR_LIFT : "0rem";
  const landing = pathname === "/"; // the landing page is always dark; the panel wears the same colors
  const programs = data?.value.kind === "ok" ? data.value.programs : [];

  return (
    <>
      {/* The orb. While the phone More sheet or the page guide is open it steps aside. */}
      <div
        className={landing ? "ari-orb dark" : "ari-orb"}
        data-frame={framed}
        hidden={overlayOpen}
        style={{ "--orb-lift": lift } as React.CSSProperties}
      >
        {/* The greeting lives in a polite live region that is always there, so its text is announced when it appears. */}
        <div role="status" className="absolute right-0 bottom-full mb-3 w-max max-w-[min(16rem,calc(100vw-2rem))]">
          {greeting && !open && (
            <div
              onClick={openPanel}
              className="ari-orb-bubble cursor-pointer rounded-[16px] border border-edge bg-card px-4 py-3 text-sm font-semibold text-card-foreground shadow-lg"
            >
              {GREETING}
            </div>
          )}
        </div>
        <span className="ari-orb-bob block">
          <button
            ref={orb}
            type="button"
            onClick={() => (open ? closePanel() : openPanel())}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls="ari-orb-panel"
            className="flex size-14 cursor-pointer items-center justify-center rounded-full border-2 border-white/70 bg-[#6d5bd0] text-white shadow-[0_6px_18px_-4px_rgb(109_91_208/0.65),0_0_22px_-4px_rgb(139_124_246/0.7)] outline-none transition-colors hover:bg-[#5f4ec2] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus"
          >
            <Sparkles aria-hidden className="size-6" />
            <span className="sr-only">Ask Ari</span>
          </button>
        </span>
      </div>

      {everOpened && (
        <div className={landing ? "dark" : undefined}>
          {open && <div aria-hidden onClick={closePanel} className="fixed inset-0 z-[55] bg-black/40" data-orb-backdrop />}
          <div
            ref={panel}
            id="ari-orb-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ari-orb-title"
            data-state={open ? "open" : "closed"}
            inert={!open}
            className="ari-orb-panel fixed right-3 bottom-3 z-[56] flex max-h-[min(44rem,calc(100dvh-1.5rem))] w-[min(30rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-[24px] border-2 border-[color-mix(in_oklch,var(--teal-text)_55%,#8b7cf6)] bg-background text-foreground shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b px-5 py-3">
              <h2 id="ari-orb-title" className="flex items-center gap-2 font-heading text-lg font-bold text-primary">
                <Sparkles aria-hidden className="size-5" />
                Ask Ari
              </h2>
              <button
                ref={closeButton}
                type="button"
                onClick={closePanel}
                className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full hover:bg-muted focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus"
              >
                <X aria-hidden className="size-5" />
                <span className="sr-only">Close Ask Ari</span>
              </button>
            </div>
            <div className="flex flex-col gap-4 overflow-y-auto p-5">
              <p className="text-sm font-bold text-foreground">{SAMPLE_DATA_LABEL}</p>
              <p className="text-foreground">{ARI_INTRO_LINE}</p>
              {data === null && (
                <p role="status" className="text-sm text-muted-foreground">
                  Getting the programs…
                </p>
              )}
              {data?.value.kind === "unavailable" && (
                <p role="alert" className="text-foreground">
                  We couldn&apos;t load the programs just now. Close this and try again in a moment.
                </p>
              )}
              {data?.value.kind === "ok" && (
                <>
                  <div className="flex flex-col gap-2 text-center">
                    <p className="text-sm text-muted-foreground">Asking about {programs.length} programs</p>
                    <p className="text-sm text-foreground">
                      {data.value.example ? "These are example programs. Pick your own in Browse to ask about them." : "The programs you picked"}
                    </p>
                    <ul className="flex flex-wrap justify-center gap-2">
                      {programs.map((p) => (
                        <li key={p.id} className="rounded-md bg-muted px-2.5 py-1 text-sm font-medium text-foreground">
                          {p.name}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <AskAriPanel key={data.key} programs={programs} returnTo={returnTo} beforeAsk={() => refreshSession(getToken)} />
                  <Link
                    href={ariHref(programs.map((p) => p.id))}
                    className="inline-flex min-h-11 w-fit items-center self-center text-primary underline underline-offset-4"
                  >
                    Open the full Ask Ari page
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
