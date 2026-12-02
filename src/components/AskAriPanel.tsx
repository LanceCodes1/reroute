"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { askAriAction, type AskAriState } from "@/app/compare/actions";
import { Button } from "@/components/ui/button";

const MAX_NOTE = 300;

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
  const names = new Map(programs.map((p) => [p.id, p.name]));

  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-card p-4 text-card-foreground">
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-lg font-semibold">Ask Ari</h2>
        <p className="text-sm text-muted-foreground">Ari explains the numbers above. It doesn&apos;t pick for you.</p>
      </div>

      <form action={formAction} className="flex flex-col gap-3">
        <input type="hidden" name="ids" value={programs.map((p) => p.id).join(",")} />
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
            <ul className="flex flex-col gap-2">
              {state.result.answer.programs.map((p) => {
                const name = names.get(p.id) ?? p.id;
                // Label the takeaway with its program unless it already starts with the name.
                const named = p.takeaway.startsWith(name);
                return (
                  <li key={p.id} className="text-foreground">
                    {!named && <span className="font-medium">{name}: </span>}
                    {p.takeaway}
                  </li>
                );
              })}
            </ul>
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
