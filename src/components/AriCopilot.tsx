"use client";

import "@/components/AriCopilot.css";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useAuth } from "@clerk/nextjs";
import { X } from "lucide-react";
import { guideFor } from "@/lib/guide";
import { compareBarShowing } from "@/lib/ariOrb";
import { PICKS_STORAGE_KEY, parsePicks } from "@/lib/comparePick";
import { backAct, runAct, starterChips, type Undo } from "@/lib/copilot/browser";
import { PICKS_EVENT, getTabPicks, setTabPicks } from "@/lib/copilot/tabPicks";
import { copilotPage } from "@/lib/copilot/pages";
import type { CopilotResponse } from "@/lib/copilot/runCopilot";
import type { CopilotAct } from "@/lib/copilot/resolveToolCall";
import { refreshSession } from "@/lib/sessionRefresh";
import { headerSignInHref } from "@/lib/signInReturn";

// Ari Copilot (Lance, Dec 10): a small spark that drives the app. The server (/api/copilot) lets Claude pick from a fixed list
// of actions and builds every address; this component only shows the reply, runs the action it is given, and offers Back.
const COMPARE_BAR_LIFT = "4.9rem"; // the Compare bar's height, so the spark rides above it
const REQUEST_TIMEOUT_MS = 9_000;
const TOKEN_FRESH_MS = 45_000; // the Clerk session lasts about 60 s; refresh it only if this tab has been quiet longer
const SLOW_LINE = "That took too long. Try again, or use the buttons on this page.";
const OFFLINE_LINE = "I couldn't reach Ari just now. The buttons on this page still work.";

function subscribePicks(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(PICKS_EVENT, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(PICKS_EVENT, notify);
  };
}
const readPicks = (): string | null => {
  try {
    return window.sessionStorage.getItem(PICKS_STORAGE_KEY);
  } catch {
    return null;
  }
};

// The phone More sheet and the page guide are overlays of the app frame: while one is open the spark steps aside.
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

const nowMs = () => Date.now(); // an event-handler clock, kept out of render

type Turn = { text: string; reply: string; action: CopilotAct | null; offer: CopilotAct | null; undo: Undo | null; limited?: boolean };

export function AriCopilot() {
  const pathname = usePathname();
  const router = useRouter();
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const overlayOpen = useOverlayOpen();
  const picksRaw = useSyncExternalStore(subscribePicks, readPicks, () => null);
  const pickCount = parsePicks(picksRaw).length;

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [text, setText] = useState("");
  const history = useRef<{ role: "user" | "assistant"; content: string }[]>([]);
  const lastRefresh = useRef(0);
  const spark = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const bubble = useRef<HTMLDivElement>(null);

  const page = copilotPage(pathname);
  useEffect(() => {
    if (open && isSignedIn) input.current?.focus();
  }, [open, isSignedIn]);

  // Escape closes the bubble (a light popover, not a modal) and puts focus back on the spark.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return; // another layer (the guide, the More sheet) already used it
      e.preventDefault();
      setOpen(false);
      spark.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!page || overlayOpen) return null;
  const framed = true; // every page Ari Copilot appears on has the app frame
  const lift = compareBarShowing(pathname, pickCount) ? COMPARE_BAR_LIFT : "0rem";

  // `before` is where the person was when they asked (not where they are when the answer arrives).
  const run = (act: CopilotAct, before = { from: window.location.pathname + window.location.search, picks: getTabPicks() }): Undo | null =>
    runAct(act, {
      from: before.from,
      currentPicks: before.picks,
      setPicks: setTabPicks,
      push: (href) => router.push(href),
    });

  async function send(raw: string) {
    const message = raw.trim();
    if (!message || busy) return;
    setBusy(true);
    setTurn(null);
    setText("");
    const before = { from: window.location.pathname + window.location.search, picks: getTabPicks() };
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), REQUEST_TIMEOUT_MS);
    try {
      if (nowMs() - lastRefresh.current > TOKEN_FRESH_MS) {
        await refreshSession(getToken); // an idle tab's Clerk session may have expired
        lastRefresh.current = nowMs();
      }
      const res = await fetch("/api/copilot", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, pathname, search: window.location.search, picks: getTabPicks(), history: history.current }),
        signal: ctl.signal,
      });
      const data = (await res.json().catch(() => null)) as CopilotResponse | null;
      if (!data) return setTurn({ text: message, reply: OFFLINE_LINE, action: null, offer: null, undo: null });
      if (data.kind === "signed_out") return setTurn({ text: message, reply: "Sign in to let Ari drive.", action: null, offer: null, undo: null });
      if (data.kind === "ok" || data.kind === "fallback") {
        const undo = data.action ? run(data.action, before) : null;
        history.current = [{ role: "user", content: message }, { role: "assistant", content: data.reply }];
        return setTurn({ text: message, reply: data.reply, action: data.action, offer: data.offer, undo });
      }
      if (data.kind === "limit" || data.kind === "unavailable") return setTurn({ text: message, reply: data.reply, action: null, offer: null, undo: null, limited: true });
      setTurn({ text: message, reply: OFFLINE_LINE, action: null, offer: null, undo: null });
    } catch {
      setTurn({ text: message, reply: ctl.signal.aborted ? SLOW_LINE : OFFLINE_LINE, action: null, offer: null, undo: null });
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }

  const guide = guideFor(pathname);
  const signInHref = headerSignInHref({ pathname, search: typeof window === "undefined" ? "" : window.location.search, hash: "" });

  return (
    <div className="ari-copilot" data-frame={framed} style={{ "--cp-lift": lift } as React.CSSProperties}>
      {/* The spark comes first in the DOM so Tab from it enters the open bubble. */}
      <button
        ref={spark}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="ari-copilot-panel"
        aria-haspopup="dialog"
        className="ari-copilot-spark mr-0 flex size-16 cursor-pointer items-center justify-center rounded-full bg-transparent outline-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus"
      >
        <svg aria-hidden viewBox="0 0 64 64" className="size-14 drop-shadow-[0_4px_10px_rgb(109_91_208/0.5)]">
          <path d="M32 4 L38 24 L58 32 L38 40 L32 60 L26 40 L6 32 L26 24 Z" fill="#6d5bd0" />
          <circle cx="26" cy="31" r="3" fill="#fff" />
          <circle cx="38" cy="31" r="3" fill="#fff" />
        </svg>
        <span className="sr-only">Ari Copilot</span>
      </button>

      {open && (
        <div
          ref={bubble}
          id="ari-copilot-panel"
          role="dialog"
          aria-label="Ari Copilot"
          className="ari-copilot-bubble absolute right-4 bottom-[4.25rem] flex w-[min(20rem,calc(100vw-1.5rem))] flex-col gap-3 rounded-[16px] border border-[#d9d3f0] bg-card p-4 text-sm text-card-foreground shadow-lg dark:border-[#4a3f8a]"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base font-bold text-primary">Ari Copilot</h2>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                spark.current?.focus();
              }}
              className="-m-2 inline-flex size-11 cursor-pointer items-center justify-center rounded-full hover:bg-muted focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus"
            >
              <X aria-hidden className="size-5" />
              <span className="sr-only">Close Ari Copilot</span>
            </button>
          </div>

          {!isLoaded && <p className="text-muted-foreground">Checking sign-in…</p>}

          {isLoaded && !isSignedIn && (
            <div className="flex flex-col gap-3" data-copilot-mode="signed-out">
              {guide && (
                <>
                  <p className="font-semibold">How this page works</p>
                  <ol className="list-decimal space-y-1 pl-5">
                    {guide.steps.map((s, i) => (
                      <li key={i}>
                        {s.parts.map((p, j) => (p.control ? <strong key={j}>{p.text}</strong> : <span key={j}>{p.text}</span>))}
                      </li>
                    ))}
                  </ol>
                </>
              )}
              <Link href={signInHref} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 font-semibold text-primary-foreground">
                Sign in to let Ari drive
              </Link>
            </div>
          )}

          {isLoaded && isSignedIn && (
            <div className="flex flex-col gap-3" data-copilot-mode="signed-in">
              <div role="status" aria-live="polite" className="flex min-h-6 flex-col gap-2">
                {busy && <p className="text-muted-foreground">Ari is thinking…</p>}
                {!busy && turn && <p data-copilot-reply>{turn.reply}</p>}
                {!busy && turn?.undo && turn.action && <p className="font-semibold text-primary" data-copilot-doing>{turn.action.doing}</p>}
              </div>
              {!busy && turn?.undo && (
                <button
                  type="button"
                  onClick={() => {
                    backAct(turn.undo!, { setPicks: setTabPicks, push: (href) => router.push(href) });
                    setTurn({ ...turn, undo: null, action: null, offer: null, reply: "Okay, I took you back." });
                    input.current?.focus();
                  }}
                  className="inline-flex min-h-11 w-fit cursor-pointer items-center rounded-lg border border-primary px-4 font-semibold text-primary hover:bg-primary/10 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus"
                >
                  Back
                </button>
              )}
              {!busy && turn?.offer && (
                <button
                  type="button"
                  onClick={() => {
                    const ran = run(turn.offer!);
                    // Back still undoes everything this answer did: earlier picks and the page it started from.
                    const undo = ran && turn.undo ? { ...turn.undo, navigated: turn.undo.navigated || ran.navigated } : ran;
                    setTurn({ ...turn, action: turn.offer, offer: null, undo });
                    input.current?.focus();
                  }}
                  className="inline-flex min-h-11 w-fit cursor-pointer items-center rounded-lg bg-primary px-4 font-semibold text-primary-foreground focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus"
                >
                  {turn.offer.label}
                </button>
              )}
              {!turn && !busy && (
                <ul className="flex flex-wrap gap-2" aria-label="Things you can ask">
                  {starterChips(page).map((c) => (
                    <li key={c}>
                      <button
                        type="button"
                        onClick={() => {
                          void send(c);
                          input.current?.focus();
                        }}
                        className="min-h-11 cursor-pointer rounded-full border border-[#d9d3f0] px-3 text-left hover:bg-muted focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus dark:border-[#4a3f8a]"
                      >
                        {c}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void send(text);
                }}
                className="flex gap-2"
              >
                <label htmlFor="ari-copilot-input" className="sr-only">
                  Tell Ari what you want
                </label>
                <input
                  ref={input}
                  id="ari-copilot-input"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={300}
                  autoComplete="off"
                  placeholder="Tell Ari what you want"
                  className="min-h-11 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus"
                />
                <button
                  type="submit"
                  disabled={busy || text.trim() === ""}
                  className="inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-60 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus"
                >
                  Send
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
