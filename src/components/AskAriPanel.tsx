"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { useAuth } from "@clerk/nextjs";
import { useEffect, useRef, useState } from "react";
import { askAriAction, type AskAriState } from "@/app/compare/actions";
import { AriStatusNote } from "@/components/AriStatusNote";
import { AriSignInCard } from "@/components/AriSignInCard";
import { ALT_OUTLINE_CLASS, Button } from "@/components/ui/button";
import {
  ARI_AUTH_WAIT_MS,
  ARI_NOTE_LABEL,
  ARI_QUICK_BUTTON,
  ARI_QUICK_TITLE,
  ariPanelMode,
  ariSignInHref,
  askAriButtonVariant,
} from "@/lib/ariInvite";
import { askWithTimeout } from "@/lib/ari/askWithTimeout";
import { TAP_QUESTIONS, type TapAnswers } from "@/lib/ari/tapAnswers";
import { HOVER_LIFT, SELECTED_RING_WHEN_CHECKED } from "@/lib/selectedLook";

const MAX_NOTE = 300;

const NO_ANSWERS: TapAnswers = { money: "not_sure", zeroPay: "not_sure", hours: "not_sure" };

// One tap question as a row of large radio cards (48 px). Real radio inputs: arrow keys move between options, Tab
// moves on. Picked = amber fill plus a checkmark, never color alone; focus = the solid 3 px ring on the card.
function TapQuestion({
  q,
  value,
  onChange,
}: {
  q: (typeof TAP_QUESTIONS)[number];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 font-semibold text-foreground">{q.question}</legend>
      <div className="flex flex-wrap gap-2">
        {q.options.map((o) => (
          <label
            key={o.value}
            // Hallmark fixes (Lance, Dec 11): picked = the shared ring + the check + bold words, never an amber fill.
            className={`group flex min-h-12 cursor-pointer items-center gap-2 rounded-[16px] border border-edge bg-card px-4 text-base text-foreground has-[:checked]:border-selected has-[:checked]:font-semibold ${SELECTED_RING_WHEN_CHECKED} ${HOVER_LIFT} has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus has-[:focus-visible]:outline-solid`}
          >
            <input
              type="radio"
              name={q.key}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            <Check aria-hidden="true" className="hidden size-4 group-has-[:checked]:block" strokeWidth={3} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const HEADINGS = {
  ari: "Ari's take",
  backup: "Backup answer (Ari is unavailable right now)",
  quick: "Quick summary",
} as const;

// beforeAsk (the Ari orb only): runs right before the question is sent, e.g. to refresh the session. Absent everywhere else.
export function AskAriPanel({
  programs,
  returnTo,
  beforeAsk,
  initialNote,
}: {
  programs: { id: string; name: string }[];
  returnTo: string;
  beforeAsk?: () => Promise<void>;
  initialNote?: string; // Ari Copilot pre-fills the box; it is never sent until the person presses Ask
}) {
  // U31c: plain state, not a form action. Next runs a Server Action inside a transition that a hung request keeps
  // open, so a transition-based result couldn't show until Vercel ends the request. A thrown or hung action ends in
  // the panel within 28 s; no form reset, so the note and taps stay. Next still sends Server Actions one at a time,
  // so an ask after the 28 s message waits until the hung request ends; only the newest ask may update the panel.
  const [actionState, setActionState] = useState<AskAriState>(null);
  const [pending, setPending] = useState(false);
  const latestAsk = useRef(0);
  const asking = useRef(false); // a ref, so two quick submits before a re-render can't both start an ask
  async function ask(formData: FormData) {
    if (asking.current) return;
    asking.current = true;
    const askNo = ++latestAsk.current;
    setPending(true);
    await beforeAsk?.();
    const next = await askWithTimeout(() => askAriAction(null, formData)); // the previous answer isn't sent back
    if (askNo !== latestAsk.current) return;
    asking.current = false;
    setActionState(next);
    setPending(false);
  }
  // Clear hides the current result; each new ask returns a fresh object, so it shows again.
  const [dismissed, setDismissed] = useState<AskAriState>(null);
  const state = actionState === dismissed ? null : actionState;
  const [note, setNote] = useState(initialNote ?? "");
  // Controlled so the choices stay visible after asking (React resets uncontrolled fields after an action).
  const [answers, setAnswers] = useState<TapAnswers>(NO_ANSWERS);
  const names = new Map(programs.map((p) => [p.id, p.name]));

  // U48, display only (the server action still decides who gets Ari): nothing shows until Clerk knows who this is, so the
  // wrong version never flashes. If Clerk never loads, the signed-out cards appear after a wait so the summary still works.
  const { isLoaded, isSignedIn } = useAuth();
  const [waitedTooLong, setWaitedTooLong] = useState(false);
  useEffect(() => {
    if (isLoaded) return;
    const timer = setTimeout(() => setWaitedTooLong(true), ARI_AUTH_WAIT_MS);
    return () => clearTimeout(timer);
  }, [isLoaded]);
  const mode = ariPanelMode({ isLoaded, isSignedIn, waitedTooLong });

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void ask(new FormData(e.currentTarget));
  };
  const ids = <input type="hidden" name="ids" value={programs.map((p) => p.id).join(",")} />;
  const taps = TAP_QUESTIONS.map((q) => (
    <TapQuestion key={q.key} q={q} value={answers[q.key]} onChange={(v) => setAnswers((prev) => ({ ...prev, [q.key]: v }))} />
  ));

  return (
    // Hallmark fixes (Lance, Dec 11): the violet Ari look (edge, glow, label), not the teal-violet mix that read cyan.
    <section
      aria-labelledby="ari-panel-title"
      className="flex flex-col gap-5 rounded-[24px] border-2 border-ari-violet bg-card p-6 text-card-foreground shadow-[var(--shadow-card),0_0_40px_-12px_var(--ari-glow)] sm:p-8"
    >
      {/* U44: the page's h1 and Lance's intro line say what Ari is; this heading is for screen readers. */}
      <h2 id="ari-panel-title" className="sr-only">
        Ask about your situation
      </h2>
      {/* R2: plain centered text in the heading color, not a box that looks clickable. */}
      <p className="text-center font-heading text-base font-semibold text-balance text-ari-violet">
        Ari is an AI explainer, not a case manager.
      </p>

      <div data-ari-mode={mode} className="flex flex-col gap-4">
        {mode === "loading" && (
          <p role="status" className="flex min-h-24 items-center text-sm text-muted-foreground">
            Checking whether you&apos;re signed in…
          </p>
        )}

        {/* U48 signed out: two clear cards. No typing box, because a signed-out note never reaches Ari. */}
        {mode === "signed-out" && (
          <>
            <AriSignInCard href={ariSignInHref(returnTo)} />
            <section aria-labelledby="ari-quick-title" className="flex flex-col gap-3 rounded-[16px] border border-edge p-4 md:p-5">
              <h3 id="ari-quick-title" className="font-heading text-lg leading-tight font-bold text-foreground">
                {ARI_QUICK_TITLE}
              </h3>
              {/* method="post" keeps the answers out of the URL if someone submits before the page is interactive. */}
              <form method="post" onSubmit={submit} className="flex flex-col gap-3">
                {ids}
                <p className="text-sm text-muted-foreground">Skipping one is the same as &quot;Not sure.&quot;</p>
                {taps}
                {/* Round 3: teal-green outline and text (the other option), so the amber sign-in button stays the one main button. */}
                <Button
                  type="submit"
                  size="action-lg"
                  variant="outline"
                  disabled={pending}
                  className={`w-full sm:w-fit ${ALT_OUTLINE_CLASS}`}
                >
                  {pending ? "Getting your summary…" : ARI_QUICK_BUTTON}
                </Button>
              </form>
            </section>
          </>
        )}

        {/* R2 signed in: the 3 quick questions (open, all optional), then the typing box, then one Ask Ari button that sends both. */}
        {mode === "signed-in" && (
          <form method="post" onSubmit={submit} className="flex flex-col gap-5">
            {ids}
            <section aria-labelledby="ari-taps-title" className="flex flex-col gap-3">
              <h3 id="ari-taps-title" className="font-heading text-lg leading-tight font-bold text-foreground">
                Answer 3 quick questions (optional)
              </h3>
              <p className="text-sm text-muted-foreground">Skipping one is the same as &quot;Not sure.&quot; Your answers go with your ask.</p>
              {taps}
            </section>
            <div className="flex flex-col gap-2">
              <label htmlFor="ari-note" className="font-semibold text-foreground">
                {ARI_NOTE_LABEL}
              </label>
              <textarea
                id="ari-note"
                name="note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={MAX_NOTE}
                rows={3}
                placeholder="For example: I need income in the next two weeks and don't have a car."
                aria-describedby="ari-note-hint ari-note-privacy"
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-base text-foreground placeholder:text-muted-foreground"
              />
              <p id="ari-note-hint" className="text-sm text-muted-foreground">
                {note.length}/{MAX_NOTE} · Leave out names and case details.
              </p>
              {/* Lance's wording (Dec 6), shown only next to the typing box. */}
              <p id="ari-note-privacy" className="text-sm text-muted-foreground">
                When you&apos;re signed in, your note goes to Ari (made by Anthropic) to answer you. Reroute doesn&apos;t save it.
              </p>
            </div>
            <Button
              type="submit"
              size="action-lg"
              variant={askAriButtonVariant({ isLoaded, isSignedIn })}
              disabled={pending}
              className="w-full sm:w-fit"
            >
              {pending ? "Asking Ari…" : state?.ok ? "Ask Ari again" : "Ask Ari"}
            </Button>
          </form>
        )}
      </div>

      <div aria-live="polite">
        {/* Signed out, Ari never sees the ask, so the waiting line doesn't say it does. */}
        {pending && (
          <p className="text-sm text-muted-foreground">
            {mode === "signed-out" ? "Building your quick summary…" : "Ari is reading the comparison…"}
          </p>
        )}
        {!pending && state && !state.ok && <p className="text-sm text-foreground">{state.message}</p>}
        {!pending && state?.ok && (
          <article className="flex flex-col gap-3 rounded-[16px] border bg-background p-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-heading text-base font-semibold text-foreground">{HEADINGS[state.result.source]}</h3>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setDismissed(actionState);
                  setNote("");
                  setAnswers(NO_ANSWERS);
                }}
              >
                Clear
              </Button>
            </div>
            {/* Signed out, the sign-in card above is the one sign-in link; this is for a session the server didn't see. */}
            {state.access === "quick" && mode !== "signed-out" && (
              <Link
                href={ariSignInHref(returnTo)}
                className="w-fit text-sm font-medium text-primary underline underline-offset-4"
              >
                Sign in for Ari&apos;s full take
              </Link>
            )}
            <AriStatusNote source={state.result.source} access={state.access} dailyLimit={state.dailyLimit} />
            <p className="text-foreground">{state.result.answer.summary}</p>
            <ul className="flex flex-col gap-3">
              {state.result.answer.paths.map((p) => (
                <li key={p.id} className="flex flex-col gap-1 rounded-[16px] border bg-card px-4 py-3 text-foreground">
                  <h4 className="font-medium">{names.get(p.id) ?? p.id}</h4>
                  {/* Code owns the count (U33): the server's line, the same on every kind of answer. */}
                  {state.outcomes[p.id] && (
                    <p className="text-sm">
                      <span className="text-muted-foreground">Where it led: </span>
                      {state.outcomes[p.id]}
                    </p>
                  )}
                  {/* U33c: code owns the rules; Ari never sees them. No rule, no line. */}
                  {state.rules?.[p.id] && (
                    <p className="text-sm">
                      <span className="text-muted-foreground">Program rule: </span>
                      {state.rules[p.id]}
                    </p>
                  )}
                  <p>{p.longView}</p>
                  {/* U33: the server's stop and effort lines, folded so Ari's words for this person come first. */}
                  <details className="text-sm">
                    <summary className="flex min-h-11 cursor-pointer items-center font-medium text-primary underline underline-offset-4">
                      See the numbers
                    </summary>
                    <p>
                      <span className="text-muted-foreground">Where people stopped: </span>
                      {p.stops}
                    </p>
                    <p>{p.effort}</p>
                  </details>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-1">
              <h4 className="text-sm font-semibold text-muted-foreground">What to weigh</h4>
              <p className="text-foreground">{state.result.answer.tradeoff}</p>
            </div>
            <div className="flex flex-col gap-1">
              <h4 className="text-sm font-semibold text-muted-foreground">Questions to ask the program</h4>
              <ul className="list-disc pl-5 text-foreground">
                {state.result.answer.questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </div>
          </article>
        )}
      </div>
    </section>
  );
}
