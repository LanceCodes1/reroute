"use client";

import { useState } from "react";
import { OUTSIDE_LEAVES_LINE, outsideHref } from "@/lib/askOutside";

// C5 "Ask another AI", U44: pick one of three server-built questions, then open Claude or ChatGPT in a new tab with it
// typed in (?q=). The click also copies it, as the backup if the site doesn't fill it in. No logos. Round 3: the choices are
// small and quiet (still 44 px); the Open links are solid teal-green (the other option), so Ask Ari stays the one amber button.
const TARGETS = [
  { site: "claude", label: "Open in Claude ↗", name: "Claude" },
  { site: "chatgpt", label: "Open in ChatGPT ↗", name: "ChatGPT" },
] as const;

export type OutsideChoiceView = { key: string; label: string; question: string };
type Status = { kind: "copied"; site: string } | { kind: "failed" } | null;

export function AskOutside({ choices }: { choices: OutsideChoiceView[] }) {
  const [selected, setSelected] = useState(choices[0]?.key);
  const [status, setStatus] = useState<Status>(null);
  const question = (choices.find((c) => c.key === selected) ?? choices[0])?.question ?? "";

  function copy(site: string) {
    try {
      const pending = navigator.clipboard?.writeText(question);
      if (!pending) {
        setStatus({ kind: "failed" });
        return;
      }
      pending.then(
        () => setStatus({ kind: "copied", site }),
        () => setStatus({ kind: "failed" }),
      );
    } catch {
      setStatus({ kind: "failed" });
    }
  }

  return (
    <section aria-labelledby="ask-outside-title" className="flex flex-col gap-3 rounded-[20px] border bg-card p-5 text-card-foreground md:p-6">
      <h2 id="ask-outside-title" className="font-heading text-lg leading-tight font-bold">
        Ask another AI
      </h2>
      <p className="text-sm text-muted-foreground">
        Each question uses these programs&apos; pay, where they led, length, area and projected earnings, labeled as sample
        data. Nothing about you is in it. These sites are run by other companies.
      </p>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-semibold text-foreground">Pick a question</legend>
        <div className="flex flex-wrap gap-2">
          {choices.map((c) => (
            <label
              key={c.key}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[14px] border border-border px-3 py-1.5 text-sm text-muted-foreground has-[:checked]:border-edge has-[:checked]:bg-muted has-[:checked]:font-semibold has-[:checked]:text-foreground has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus has-[:focus-visible]:outline-solid"
            >
              <input
                type="radio"
                name="ask-outside-choice"
                value={c.key}
                checked={selected === c.key}
                onChange={() => {
                  setSelected(c.key);
                  setStatus(null);
                }}
                className="size-4 accent-foreground"
              />
              {c.label}
            </label>
          ))}
        </div>
      </fieldset>

      <p className="text-sm font-semibold text-foreground">{OUTSIDE_LEAVES_LINE}</p>
      <div className="flex flex-wrap gap-2">
        {TARGETS.map((t) => (
          <a
            key={t.site}
            href={outsideHref(t.site, question)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => copy(t.name)}
            className="flex min-h-12 items-center rounded-[16px] bg-alt px-5 text-base font-semibold text-alt-foreground shadow-[var(--shadow-button)] hover:bg-[color-mix(in_oklch,var(--alt),var(--foreground)_10%)]"
          >
            {t.label}
          </a>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">It also copies the question, so you can paste it if it isn&apos;t typed in.</p>

      <div aria-live="polite">
        {status?.kind === "copied" && (
          <p className="text-sm text-foreground">Copied too. If {status.site} didn&apos;t fill it in, paste it there.</p>
        )}
      </div>
      {status?.kind === "failed" && (
        <div className="flex flex-col gap-2">
          <label htmlFor="ask-outside-fallback" className="text-sm font-semibold text-foreground" role="alert">
            Copying didn&apos;t work here. If the question isn&apos;t typed in, select it below and copy it yourself.
          </label>
          <textarea
            id="ask-outside-fallback"
            readOnly
            value={question}
            rows={8}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
          />
        </div>
      )}

      <details className="rounded-[16px] border">
        <summary className="flex min-h-12 cursor-pointer items-center px-4 font-semibold text-primary underline underline-offset-4">
          See the question
        </summary>
        <pre className="border-t px-4 py-3 font-sans text-sm whitespace-pre-wrap text-foreground">{question}</pre>
      </details>
    </section>
  );
}
