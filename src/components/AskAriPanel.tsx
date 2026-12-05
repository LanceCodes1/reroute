"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { askAriAction, type AskAriState } from "@/app/compare/actions";
import { Button } from "@/components/ui/button";
import { TAP_QUESTIONS, type TapAnswers } from "@/lib/ari/tapAnswers";

const MAX_NOTE = 300;

const NO_ANSWERS: TapAnswers = { money: "not_sure", zeroPay: "not_sure", hours: "not_sure" };

// One tap question as a row of chips. Real radio inputs: arrow keys move between options, Tab moves on.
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
      <legend className="mb-1 text-sm font-medium text-foreground">{q.question}</legend>
      <div className="flex flex-wrap gap-2">
        {q.options.map((o) => (
          <label
            key={o.value}
            className="cursor-pointer rounded-full border px-3 py-1.5 text-sm text-foreground has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
          >
            <input
              type="radio"
              name={q.key}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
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

export function AskAriPanel({ programs, returnTo }: { programs: { id: string; name: string }[]; returnTo: string }) {
  const [actionState, formAction, pending] = useActionState<AskAriState, FormData>(askAriAction, null);
  // Clear hides the current result; each new ask returns a fresh object, so it shows again.
  const [dismissed, setDismissed] = useState<AskAriState>(null);
  const state = actionState === dismissed ? null : actionState;
  const [note, setNote] = useState("");
  // Controlled so the choices stay visible after asking (React resets uncontrolled fields after an action).
  const [answers, setAnswers] = useState<TapAnswers>(NO_ANSWERS);
  const names = new Map(programs.map((p) => [p.id, p.name]));

  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-card p-4 text-card-foreground">
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-lg font-semibold">Ask Ari</h2>
        <p className="text-sm text-muted-foreground">
          Ari explains the numbers above, including the long view. It doesn&apos;t pick for you.
        </p>
      </div>

      <form action={formAction} className="flex flex-col gap-3">
        <input type="hidden" name="ids" value={programs.map((p) => p.id).join(",")} />
        <p className="text-sm text-muted-foreground">Three quick questions (optional). Skipping one is the same as &quot;Not sure.&quot;</p>
        {TAP_QUESTIONS.map((q) => (
          <TapQuestion
            key={q.key}
            q={q}
            value={answers[q.key]}
            onChange={(v) => setAnswers((prev) => ({ ...prev, [q.key]: v }))}
          />
        ))}
        <label htmlFor="ari-note" className="text-sm font-medium text-foreground">
          Your situation (optional)
        </label>
        <textarea
          id="ari-note"
          name="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={MAX_NOTE}
          rows={3}
          placeholder="For example: I need income in the next two weeks and don't have a car."
          aria-describedby="ari-note-hint"
          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        />
        <p id="ari-note-hint" className="text-xs text-muted-foreground">
          {note.length}/{MAX_NOTE} · Not saved. Leave out names and case details.
        </p>
        <Button type="submit" size="lg" disabled={pending} className="w-full px-4 sm:w-fit">
          {pending ? "Asking Ari…" : state?.ok ? "Ask Ari again" : "Ask Ari"}
        </Button>
      </form>

      <div aria-live="polite">
        {pending && <p className="text-sm text-muted-foreground">Ari is reading the comparison…</p>}
        {!pending && state && !state.ok && <p className="text-sm text-foreground">{state.message}</p>}
        {!pending && state?.ok && (
          <article className="flex flex-col gap-3 rounded-lg border bg-background p-4">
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
            {state.access === "quick" && (
              <Link
                href={`/sign-in?${new URLSearchParams({ redirect_url: returnTo })}`}
                className="w-fit text-sm font-medium text-primary underline underline-offset-4"
              >
                Sign in for Ari&apos;s full take
              </Link>
            )}
            {state.access === "over_limit" && (
              <p className="text-sm text-muted-foreground">
                You&apos;ve used today&apos;s {state.dailyLimit} Ari answers. Back tomorrow.
              </p>
            )}
            <p className="text-foreground">{state.result.answer.summary}</p>
            <ul className="flex flex-col gap-3">
              {state.result.answer.paths.map((p) => (
                <li key={p.id} className="flex flex-col gap-1 rounded-lg border bg-card px-3 py-2 text-foreground">
                  <h4 className="font-medium">{names.get(p.id) ?? p.id}</h4>
                  <p>{p.longView}</p>
                  <p className="text-sm">
                    <span className="text-muted-foreground">Where people stopped: </span>
                    {p.stops}
                  </p>
                  <p className="text-sm">{p.effort}</p>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-1">
              <h4 className="text-sm font-semibold text-muted-foreground">What fits your answers</h4>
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
