"use client";

import { useState } from "react";

// C5 "Ask another AI": copy a question built on the server, then open another AI in a new tab. Text links, no logos.
// The links are real <a target="_blank">: the copy starts inside the click (the browser allows it there), the tab
// opens as a normal link, and no question text goes into the URL.
const TARGETS = [
  { label: "Ask Claude", href: "https://claude.ai/new", site: "Claude" },
  { label: "Ask ChatGPT", href: "https://chatgpt.com/", site: "ChatGPT" },
] as const;

type Status = { kind: "copied"; site: string } | { kind: "failed" } | null;

export function AskOutside({ question }: { question: string }) {
  const [status, setStatus] = useState<Status>(null);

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
        Each button copies a question with these programs&apos; pay, where they led, length, area and projected earnings,
        labeled as sample data. Nothing about you is in it. Then it opens that site in a new tab: paste the question there.
        These sites are run by other companies.
      </p>
      <div className="flex flex-wrap gap-2">
        {TARGETS.map((t) => (
          <a
            key={t.href}
            href={t.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => copy(t.site)}
            className="flex min-h-12 items-center rounded-[16px] border border-edge bg-card px-4 text-base font-semibold text-foreground hover:bg-muted"
          >
            {t.label}
          </a>
        ))}
      </div>

      <div aria-live="polite">
        {status?.kind === "copied" && (
          <p className="text-sm text-foreground">Copied. Paste it into {status.site}.</p>
        )}
      </div>
      {status?.kind === "failed" && (
        <div className="flex flex-col gap-2">
          <label htmlFor="ask-outside-fallback" className="text-sm font-semibold text-foreground" role="alert">
            Copying didn&apos;t work here. Select the question below and copy it yourself.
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
