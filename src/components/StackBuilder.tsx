"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import type { StackOption } from "@/lib/loadStackOptions";
import { formatMoneyCents } from "@/lib/pathChart/formatMoney";
import { combineStack, firstPaidLabel } from "@/lib/stack/combineStack";
import { STACK_STORAGE_KEY, clearStack, readStack, writeStack, type SavedStack } from "@/lib/stack/stackStorage";
import { payerSpans } from "@/lib/stack/payerSpans";
import { stackExample } from "@/lib/stack/stackExample";

type Form = { aId: string; aStart: number; bId: string; bStart: number };
const EMPTY: Form = { aId: "", aStart: 1, bId: "", bStart: 4 };
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const BAR_AREA_PX = 120;

// The saved stack lives in localStorage; useSyncExternalStore keeps the server and first client render equal (empty).
const STACK_EVENT = "reroute:stack";
function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
function rawSaved(): string | null {
  try {
    return storage()?.getItem(STACK_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}
function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(STACK_EVENT, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(STACK_EVENT, notify);
  };
}

const toForm = (s: SavedStack): Form => ({ aId: s.a.programId, aStart: s.a.startMonth, bId: s.b.programId, bStart: s.b.startMonth });

const REASON_TEXT = {
  same_program: "Pick two different programs.",
  b_not_after_a: "The second program has to start after the first one.",
  bad_start: "Pick a start month from 1 to 12.",
  unknown_program: "Pick two programs.",
} as const;

// U40: a program's name links to its page (every option is an active program); "(if hired)" stays outside the link.
// `tap`: a 44 px tall tap area for links in lists (the heading's links stay inline in the sentence).
function ProgramName({ option, tap = false }: { option: StackOption; tap?: boolean }) {
  return (
    <>
      <Link
        href={`/programs/${encodeURIComponent(option.id)}`}
        className={`text-primary underline underline-offset-4 ${tap ? "inline-flex min-h-11 items-center" : ""}`}
      >
        {option.name}
      </Link>
      {option.ifHired && " (if hired)"}
    </>
  );
}

const monthsLabel = (from: number, to: number) => (from === to ? `Month ${from}` : `Months ${from}–${to}`);

export function StackBuilder({ options }: { options: StackOption[] }) {
  const ids = options.map((o) => o.id);
  const raw = useSyncExternalStore(subscribe, rawSaved, () => null);
  // `draft` is this visit's edits; it also keeps working when storage is blocked.
  const [draft, setDraft] = useState<Form | null>(null);
  const saved = raw ? readStack({ getItem: () => raw }, ids) : null;
  const form = draft ?? (saved ? toForm(saved) : EMPTY);

  const byId = new Map(options.map((o) => [o.id, o]));
  const a = byId.get(form.aId);
  const b = byId.get(form.bId);
  const result =
    a && b
      ? combineStack(
          { programId: a.id, startMonth: form.aStart },
          { programId: b.id, startMonth: form.bStart },
          [a.projection, b.projection],
        )
      : null;

  function update(next: Form) {
    setDraft(next);
    const check = byId.get(next.aId) && byId.get(next.bId)
      ? combineStack(
          { programId: next.aId, startMonth: next.aStart },
          { programId: next.bId, startMonth: next.bStart },
          options.map((o) => o.projection),
        )
      : null;
    // Only a valid stack is saved: ids and start months, never money.
    if (check?.ok) {
      writeStack(storage(), { a: { programId: next.aId, startMonth: next.aStart }, b: { programId: next.bId, startMonth: next.bStart } });
      window.dispatchEvent(new Event(STACK_EVENT));
    }
  }

  function clear() {
    clearStack(storage());
    setDraft(EMPTY);
    window.dispatchEvent(new Event(STACK_EVENT));
  }

  // U36: offered only while nothing is picked, and only if both example programs are available.
  const example = stackExample(ids);
  const empty = !form.aId && !form.bId;

  const nameOf = (o: StackOption) => (o.ifHired ? `${o.name} (if hired)` : o.name);
  const top = result?.ok ? Math.max(0, ...result.months.map((m) => m.mid ?? 0)) : 0;

  return (
    <section aria-labelledby="stack-picks" className="flex flex-col gap-6">
      <h2 id="stack-picks" className="sr-only">
        Your two programs
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {(["a", "b"] as const).map((slot) => {
          const idKey = slot === "a" ? "aId" : "bId";
          const startKey = slot === "a" ? "aStart" : "bStart";
          const title = slot === "a" ? "First program" : "Second program (takes over)";
          // min-w-0: a fieldset is as wide as its widest option by default, which pushed the page 14 px sideways at 390 px.
          return (
            <fieldset key={slot} className="flex min-w-0 flex-col gap-3 rounded-[20px] border bg-card p-5 shadow-[var(--shadow-card)]">
              <legend className="px-1 font-heading font-bold">{title}</legend>
              <label className="flex flex-col gap-1 text-sm">
                Program
                <select
                  id={`stack-${slot}-program`}
                  className="h-11 w-full min-w-0 rounded-md border bg-background px-3 text-base"
                  value={form[idKey]}
                  onChange={(e) => update({ ...form, [idKey]: e.target.value })}
                >
                  <option value="">Pick a program</option>
                  {options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {nameOf(o)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Start month (months since coming home)
                <select
                  className="h-11 w-full min-w-0 rounded-md border bg-background px-3 text-base"
                  value={form[startKey]}
                  onChange={(e) => update({ ...form, [startKey]: Number(e.target.value) })}
                >
                  {MONTHS.map((m) => (
                    <option key={m} value={m}>
                      Month {m}
                    </option>
                  ))}
                </select>
              </label>
            </fieldset>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <p>Saved on this device only.</p>
        {empty && example && (
          <Button
            type="button"
            variant="outline"
            size="action"
            className="lift"
            onClick={() => {
              update(toForm(example));
              // This button goes away once the stack is filled: keep keyboard focus on the first program instead.
              requestAnimationFrame(() => document.getElementById("stack-a-program")?.focus());
            }}
          >
            Try an example
          </Button>
        )}
        <Button type="button" variant="outline" size="action" className="lift" onClick={clear}>
          Clear
        </Button>
      </div>

      {result && !result.ok && <p role="alert">{REASON_TEXT[result.reason]}</p>}
      {!result && <p className="text-muted-foreground">Pick two programs to see your money line.</p>}

      {result?.ok && a && b && (
        <article aria-labelledby="stack-result" className="flex flex-col gap-5 rounded-[20px] border bg-card p-5 shadow-[var(--shadow-card)] md:p-6">
          <h2 id="stack-result" className="font-heading text-[22px] leading-tight font-bold md:text-[26px]">
            Your first year: <ProgramName option={a} />, then <ProgramName option={b} />
          </h2>
          <p>
            {nameOf(b)} takes over from Month {result.handOffMonth}.
            {form.aStart > 1 && ` Before Month ${form.aStart}, neither program has started ($0).`}
          </p>

          {/* U40: the three big figures first, so the result reads at a glance. */}
          {/* Big, tabular figures; one per row on phones so each stays readable. */}
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex flex-col">
              <dt className="text-sm text-muted-foreground">Over Year 1</dt>
              <dd className="num text-[28px] leading-tight font-bold md:text-[32px]">{formatMoneyCents(result.year1Total)}</dd>
            </div>
            <div className="flex flex-col">
              <dt className="text-sm text-muted-foreground">Months at $0</dt>
              <dd className="num text-[28px] leading-tight font-bold md:text-[32px]">{result.zeroPayMonths ?? "Not enough info"}</dd>
            </div>
            <div className="flex flex-col">
              <dt className="text-sm text-muted-foreground">First paid month</dt>
              <dd className="text-[28px] leading-tight font-bold md:text-[32px]">{firstPaidLabel(result.firstPaidMonth)}</dd>
            </div>
          </dl>

          {/* One neutral color on one scale; dashed = $0, hatched = not enough info. No color judgment. */}
          <div data-stack-bars aria-hidden="true" className="flex items-end gap-1" style={{ height: BAR_AREA_PX + 20 }}>
            {result.months.map((m) => {
              const height = m.mid !== null && top > 0 ? Math.round((m.mid / top) * BAR_AREA_PX) : 0;
              return (
                <div
                  key={m.month}
                  className={`flex flex-1 flex-col items-center justify-end gap-1 ${m.month === result.handOffMonth ? "border-l-2 border-foreground/40 pl-0.5" : ""}`}
                >
                  {m.mid === null ? (
                    <div
                      className="w-full rounded-sm border border-muted-foreground"
                      style={{ height: BAR_AREA_PX / 2, background: "repeating-linear-gradient(45deg, transparent 0 4px, var(--muted-foreground) 4px 5px)" }}
                    />
                  ) : m.mid > 0 ? (
                    <div className="w-full rounded-sm bg-primary" style={{ height: Math.max(height, 2) }} />
                  ) : (
                    <div className="h-3 w-full rounded-sm border border-dashed border-muted-foreground" />
                  )}
                  <span className="num text-xs leading-none text-muted-foreground">{m.month}</span>
                </div>
              );
            })}
          </div>
          {/* U40: who pays which months, in words under the bars (never color alone). Side by side, sized by months, from sm. */}
          <ul data-payer-band className="-mt-3 flex flex-col gap-1 text-sm md:flex-row">
            {payerSpans(result.months).map((span) => (
              <li key={span.from} className="min-w-0 border-t-2 border-foreground/40 pt-1 [overflow-wrap:anywhere]" style={{ flexGrow: span.count, flexBasis: 0 }}>
                <span className="num font-semibold">{monthsLabel(span.from, span.to)}</span>
                {": "}
                {span.source === "none" ? "Not started yet" : <ProgramName option={span.source === a.id ? a : b} tap />}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            Month since coming home. Dashed = $0. Hatched = not enough info. The line marks where the second program takes over.
          </p>


          <ul className="flex flex-col gap-1 text-sm">
            <li>
              Effort, <ProgramName option={a} tap />: {a.effort}
            </li>
            <li>
              Effort, <ProgramName option={b} tap />: {b.effort}
            </li>
          </ul>

          <details className="text-sm">
            <summary className="cursor-pointer py-2 text-primary underline underline-offset-4">See it month by month</summary>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr>
                    <th scope="col" className="py-1 pr-4">Month</th>
                    <th scope="col" className="py-1 pr-4">Paid by</th>
                    <th scope="col" className="py-1">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {result.months.map((m) => (
                    <tr key={m.month} className="border-t">
                      <td className="py-1 pr-4">Month {m.month}</td>
                      <td className="py-1 pr-4">
                        {m.source === "none" ? "Not started yet" : nameOf(m.source === a.id ? a : b)}
                      </td>
                      <td className="py-1">{formatMoneyCents(m.mid)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>

          <p className="text-sm text-muted-foreground">{result.label}</p>
        </article>
      )}
    </section>
  );
}
