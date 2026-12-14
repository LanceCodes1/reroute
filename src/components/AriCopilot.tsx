"use client";

import "@/components/AriCopilot.css";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { textUnder } from "@/lib/copilot/textUnder";
import { keyboardInset } from "@/lib/copilot/keyboardInset";
import { useAuth } from "@clerk/nextjs";
import { Check, Mic, X } from "lucide-react";
import { guideFor } from "@/lib/guide";
import { compareBarShowing } from "@/lib/ariOrb";
import { PICKS_STORAGE_KEY, parsePicks } from "@/lib/comparePick";
import { backAct, runAct, starterChips, type Undo } from "@/lib/copilot/browser";
import { PICKS_EVENT, getTabPicks, setTabPicks } from "@/lib/copilot/tabPicks";
import { copilotPage } from "@/lib/copilot/pages";
import { GREETED_KEY, greetingFor, hasGreeted, markGreeted, skipsHello } from "@/lib/copilot/greeting";
import type { CopilotResponse } from "@/lib/copilot/runCopilot";
import type { CopilotAct } from "@/lib/copilot/resolveToolCall";
import { PRIVACY_NOTE, UNSUPPORTED_LINE, trimSpoken } from "@/lib/copilot/speech";
import { useCopilotMic } from "@/components/useCopilotMic";
import { refreshSession } from "@/lib/sessionRefresh";
import { headerSignInHref } from "@/lib/signInReturn";
import { useAriVoice } from "@/components/useAriVoice";
import { AriVoiceControls } from "@/components/AriVoiceControls";

// Ari Copilot (Lance, Dec 10): a small spark that drives the app. The server (/api/copilot) lets Claude pick from a fixed list
// of actions and builds every address; this component only shows the reply, runs the action it is given, and offers Back.
const COMPARE_BAR_LIFT = "4.9rem"; // the Compare bar's height, so the spark rides above it
const REQUEST_TIMEOUT_MS = 9_000;
const HELLO_DELAY_MS = 600; // after the page settles
const HELLO_SHOWN_MS = 4_000; // the hello fades after 4 s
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

type Turn = { text: string; reply: string; action: CopilotAct | null; offer: CopilotAct | null; undo: Undo | null; limited?: boolean; voice?: unknown };

export function AriCopilot({ voiceEnabled = false }: { voiceEnabled?: boolean }) {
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
  const [kb, setKb] = useState(0); // phone keyboard height over the page, so the sheet rides above it (0 on desktop)
  const history = useRef<{ role: "user" | "assistant"; content: string }[]>([]);
  const lastRefresh = useRef(0);
  const spark = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  // Set when Ari itself moves the person (its own navigation action or Back): the sheet and its reply then stay across that page change.
  const ariNav = useRef<{ path: string; at: number } | null>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const micBtn = useRef<HTMLButtonElement>(null);
  const stopBtn = useRef<HTMLButtonElement>(null);
  // Phase 3: Ari talks back. Speaks each new reply in the picked voice (Off by default); the reply text is the caption.
  const voice = useAriVoice({ enabled: voiceEnabled && !!isSignedIn, open: open && !overlayOpen, reply: busy ? null : (turn?.reply ?? null), token: turn?.voice ?? null });

  const page = copilotPage(pathname);
  useEffect(() => {
    if (open && isSignedIn) input.current?.focus();
  }, [open, isSignedIn]);

  // Tap to talk, then check or cross (Lance, Dec 13): the check puts the words in the text box to review; only Send sends.
  const mic = useCopilotMic({
    onSpoken: (t) => {
      setText((prev) => `${prev.trim()} ${t}`.trim().slice(0, 300));
      input.current?.focus();
    },
    busy,
  });
  const micCancel = mic.cancel;
  useEffect(() => {
    if (!open) micCancel(); // closing the sheet stops the mic
  }, [open, micCancel]);
  useEffect(() => {
    micCancel(); // so does moving to another page
  }, [pathname, micCancel]);
  const voiceStop = voice.stop;
  useEffect(() => {
    if (mic.listening) voiceStop(); // the mic starts: Ari stops talking, so it never hears itself
  }, [mic.listening, voiceStop]);
  useEffect(() => {
    if (busy) micCancel(); // a typed message started while listening: drop the half-heard words, never lose them into a busy sender
  }, [busy, micCancel]);

  // The box grows with the words (about 4 lines, then it scrolls) and shrinks back when the text is cleared.
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    const prev = el.style.height;
    el.style.height = "auto";
    const next = `${el.scrollHeight + (el.offsetHeight - el.clientHeight)}px`;
    el.style.height = prev || next;
    void el.offsetHeight; // lets the CSS height transition run from the old height to the new one
    el.style.height = next;
  }, [text, open, isSignedIn]);

  // Phones: while the sheet is open, follow the on-screen keyboard so the field, mic and Send never sit behind it.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!open || !vv) return;
    const update = () => setKb(keyboardInset(window.innerHeight, vv));
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      setKb(0);
    };
  }, [open]);

  // A page change the person made themselves (sidebar, header, any link) closes the sheet and clears the old reply, so a reply never sits
  // on a page it wasn't about. A move Ari made (ariNav, same page, a moment ago) keeps both.
  useEffect(() => {
    const nav = ariNav.current;
    ariNav.current = null;
    if (nav && nav.path === pathname && nowMs() - nav.at < 8000) return;
    setOpen(false);
    setTurn(null);
    history.current = [];
  }, [pathname]);

  // Focus follows the buttons that come and go: the check when listening starts; the mic when it ends and focus was lost
  // with the vanished buttons (the cross, Esc, nothing heard). After the check, the text box already has focus.
  useEffect(() => {
    if (mic.listening) stopBtn.current?.focus();
    else if (document.activeElement === document.body) micBtn.current?.focus();
  }, [mic.listening]);

  // Escape closes the bubble (a light popover, not a modal) and puts focus back on the spark.
  // While the mic is listening, the first Escape is the cross: it throws the words away and stops the mic.
  const listening = mic.listening;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return; // another layer (the guide, the More sheet) already used it
      e.preventDefault();
      if (listening) return micCancel();
      setOpen(false);
      spark.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, listening, micCancel]);

  // The one-time hello: first visit to this kind of page in a session, never opens the sheet, gone after 4 s.
  const [hello, setHello] = useState<string | null>(null);
  const helloEl = useRef<HTMLDivElement>(null);
  // Where the hello sits, tried in order: phones put it ABOVE the spark; wider screens beside it, then above. A spot that would touch any
  // visible page text is skipped, and with no free spot there is no hello at all. Scrolling hides it (it must never end up over content).
  useLayoutEffect(() => {
    const el = helloEl.current;
    if (!hello || !el) return;
    const phone = window.matchMedia("(max-width: 767.98px)").matches;
    const spots = phone ? ["above"] : ["beside", "above"];
    const free = spots.find((spot) => {
      el.dataset.spot = spot;
      return !textUnder(el.getBoundingClientRect());
    });
    if (!free) {
      setHello(null);
      return;
    }
    const hide = () => setHello(null);
    window.addEventListener("scroll", hide, { passive: true, once: true });
    // Pages keep loading under it (cards, fonts): if text ever slides under the hello, it goes.
    const watch = setInterval(() => {
      if (textUnder(el.getBoundingClientRect())) hide();
    }, 200);
    return () => {
      window.removeEventListener("scroll", hide);
      clearInterval(watch);
    };
  }, [hello]);
  useEffect(() => {
    if (!page || skipsHello(page)) return;
    let raw: string | null = null;
    try {
      raw = window.sessionStorage.getItem(GREETED_KEY);
    } catch {}
    if (hasGreeted(raw, page)) return;
    let hide: ReturnType<typeof setTimeout> | undefined;
    const show = setTimeout(() => {
      try {
        window.sessionStorage.setItem(GREETED_KEY, markGreeted(raw, page));
      } catch {}
      setHello(greetingFor(page));
      hide = setTimeout(() => setHello(null), HELLO_SHOWN_MS);
    }, HELLO_DELAY_MS);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
      setHello(null);
    };
  }, [page]);

  if (!page || overlayOpen) return null;
  const framed = true; // every page Ari Copilot appears on has the app frame
  const lift = compareBarShowing(pathname, pickCount) ? COMPARE_BAR_LIFT : "0rem";

  const ariPush = (href: string) => {
    ariNav.current = { path: new URL(href, window.location.href).pathname, at: nowMs() };
    router.push(href);
  };

  // `before` is where the person was when they asked (not where they are when the answer arrives).
  const run = (act: CopilotAct, before = { from: window.location.pathname + window.location.search, picks: getTabPicks() }): Undo | null =>
    runAct(act, {
      from: before.from,
      currentPicks: before.picks,
      setPicks: setTabPicks,
      push: ariPush,
    });

  async function send(raw: string) {
    const message = raw.trim();
    if (!message || busy) return;
    setBusy(true);
    setTurn(null);
    setText("");
    const before = { from: window.location.pathname + window.location.search, picks: getTabPicks() };
    const askedOn = window.location.pathname;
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
      if (window.location.pathname !== askedOn) return; // the person moved on while Ari was thinking: that answer is about another page
      if (!data) return setTurn({ text: message, reply: OFFLINE_LINE, action: null, offer: null, undo: null });
      if (data.kind === "signed_out") return setTurn({ text: message, reply: "Sign in to let Ari drive.", action: null, offer: null, undo: null });
      if (data.kind === "ok" || data.kind === "fallback") {
        const undo = data.action ? run(data.action, before) : null;
        history.current = [{ role: "user", content: message }, { role: "assistant", content: data.reply }];
        return setTurn({ text: message, reply: data.reply, action: data.action, offer: data.offer, undo, voice: (data as { voice?: unknown }).voice });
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
    <div className="ari-copilot" data-frame={framed} style={{ "--cp-lift": lift, "--cp-kb": `${kb}px` } as React.CSSProperties}>
      {/* The spark comes first in the DOM so Tab from it enters the open bubble. */}
      <button
        ref={spark}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="ari-copilot-panel"
        aria-haspopup="dialog"
        className="ari-copilot-spark flex size-11 cursor-pointer items-center justify-center rounded-full bg-transparent outline-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus"
      >
        <svg aria-hidden viewBox="0 0 64 64" className="size-9 drop-shadow-[0_3px_6px_rgb(109_91_208/0.5)]">
          <path d="M32 4 L41 23 L60 32 L41 41 L32 60 L23 41 L4 32 L23 23 Z" fill="#6d5bd0" />
          <ellipse className="ari-copilot-eye" cx="26" cy="29" rx="2.8" ry="3.2" fill="#fff" />
          <ellipse className="ari-copilot-eye" cx="38" cy="29" rx="2.8" ry="3.2" fill="#fff" />
          <path d="M27.5 36 Q32 40.5 36.5 36" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <span className="sr-only">Ari Copilot</span>
      </button>

      {hello && !open && (
        <div ref={helloEl} aria-hidden="true" className="ari-copilot-hello pointer-events-none absolute w-max max-w-[13rem] rounded-[12px] border border-[#d9d3f0] bg-card px-3 py-1.5 text-xs text-card-foreground shadow-md dark:border-[#4a3f8a]">
          {hello}
        </div>
      )}

      {open && (
        <div
          ref={bubble}
          id="ari-copilot-panel"
          role="dialog"
          aria-label="Ari Copilot"
          className="ari-copilot-bubble absolute right-0 bottom-[3.5rem] flex flex-col gap-3 overflow-hidden rounded-[16px] p-4 text-sm text-card-foreground"
        >
          <div className="flex shrink-0 items-center justify-between gap-2">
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
            <div className="flex min-h-0 flex-col gap-3 overflow-y-auto" data-copilot-mode="signed-out">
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
            <div className="flex min-h-0 flex-col gap-3" data-copilot-mode="signed-in">
              <div data-copilot-scroll className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
              <div role="status" aria-live="polite" className="flex min-h-6 flex-col gap-2">
                {busy && <p className="text-muted-foreground">Ari is thinking…</p>}
                {!busy && turn && <p data-copilot-reply>{turn.reply}</p>}
                {!busy && turn?.undo && turn.action && <p className="font-semibold text-primary" data-copilot-doing>{turn.action.doing}</p>}
              </div>
              {!busy && turn?.undo && (
                <button
                  type="button"
                  onClick={() => {
                    backAct(turn.undo!, { setPicks: setTabPicks, push: ariPush });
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
                <ul className="flex flex-wrap gap-1.5" aria-label="Things you can ask">
                  {starterChips(page).map((c) => (
                    <li key={c}>
                      <button
                        type="button"
                        onClick={() => {
                          void send(c);
                          input.current?.focus();
                        }}
                        className="min-h-11 cursor-pointer rounded-full border border-ari-violet px-3 text-left hover:bg-muted focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus"
                      >
                        {c}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void send(text);
                }}
                className="flex shrink-0 gap-2"
              >
                <label htmlFor="ari-copilot-input" className="sr-only">
                  Tell Ari what you want
                </label>
                <textarea
                  ref={input}
                  id="ari-copilot-input"
                  rows={1}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    // Enter sends (as before); Shift+Enter is a new line.
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                  maxLength={300}
                  autoComplete="off"
                  placeholder="Tell Ari what you want"
                  className="ari-copilot-input max-h-[108px] min-h-11 min-w-0 flex-1 resize-none overflow-y-auto rounded-[14px] border border-input bg-background px-3.5 py-2.5 leading-[1.4] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus"
                />
                {mic.supported && !mic.listening && (
                  <button
                    ref={micBtn}
                    type="button"
                    aria-label="Talk to Ari"
                    aria-disabled={busy}
                    {...mic.press}
                    className="ari-copilot-mic inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-primary text-primary select-none aria-disabled:opacity-60 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus"
                  >
                    <Mic aria-hidden className="size-5" />
                  </button>
                )}
                {mic.supported && mic.listening && (
                  <>
                    <button
                      ref={stopBtn}
                      type="button"
                      aria-label="Stop and review"
                      data-listening="true"
                      onClick={mic.stop}
                      className="ari-copilot-mic inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-primary bg-primary text-primary-foreground select-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus"
                    >
                      <Check aria-hidden className="size-5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Cancel"
                      onClick={mic.cancel}
                      className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-input text-foreground select-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus"
                    >
                      <X aria-hidden className="size-5" />
                    </button>
                  </>
                )}
                <button
                  type="submit"
                  disabled={busy || text.trim() === ""}
                  className="inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-60 focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus"
                >
                  Send
                </button>
              </form>
              <p role="status" className="sr-only">
                {mic.listening ? "Listening" : ""}
              </p>
              {mic.listening && (
                <p data-copilot-caption aria-live="off" className="text-sm text-muted-foreground">
                  {trimSpoken(mic.state.caption) || "Listening…"}
                </p>
              )}
              {!mic.listening && mic.state.line && (
                <p role="status" data-copilot-voice-line className="text-sm">
                  {mic.state.line}
                </p>
              )}
              {mic.supported === true && !mic.state.line && !mic.listening && <p className="text-[11px] leading-snug text-muted-foreground">{PRIVACY_NOTE}</p>}
              {mic.supported === false && <p data-copilot-voice-line className="text-xs text-muted-foreground">{UNSUPPORTED_LINE}</p>}
              <AriVoiceControls voice={voice} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
