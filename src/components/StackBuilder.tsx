"use client";

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import type { StackOption } from "@/lib/loadStackOptions";
import { formatMoneyCents } from "@/lib/pathChart/formatMoney";
import { combineStack, firstPaidLabel } from "@/lib/stack/combineStack";
import { STACK_STORAGE_KEY, clearStack, readStack, writeStack, type SavedStack } from "@/lib/stack/stackStorage";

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
            <fieldset key={slot} className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4">
              <legend className="px-1 font-medium">{title}</legend>
              <label className="flex flex-col gap-1 text-sm">
                Program
                <select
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
        <Button type="button" variant="outline" onClick={clear}>
          Clear
        </Button>
      </div>

      {result && !result.ok && <p role="alert">{REASON_TEXT[result.reason]}</p>}
      {!result && <p className="text-muted-foreground">Pick two programs to see your money line.</p>}

      {result?.ok && a && b && (
        <article aria-labelledby="stack-result" className="flex flex-col gap-4 rounded-xl border bg-card p-5">
          <h2 id="stack-result" className="font-heading text-xl font-semibold text-primary">
            Your first year: {nameOf(a)}, then {nameOf(b)}
          </h2>
          <p>
            {nameOf(b)} takes over from Month {result.handOffMonth}.
            {form.aStart > 1 && ` Before Month ${form.aStart}, neither program has started ($0).`}
          </p>

          {/* One neutral color on one scale; dashed = $0, hatched = not enough info. No color judgment. */}
          <div aria-hidden="true" className="flex items-end gap-1" style={{ height: BAR_AREA_PX + 20 }}>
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
                  <span className="text-[10px] leading-none text-muted-foreground">{m.month}</span>
                </div>
              );
            })}
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">
            Month since coming home. Dashed = $0. Hatched = not enough info. The line marks where the second program takes over.
          </p>

          <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
            <div className="flex flex-col">
              <dt className="text-muted-foreground">Over Year 1</dt>
              <dd className="font-medium">{formatMoneyCents(result.year1Total)}</dd>
            </div>
            <div className="flex flex-col">
              <dt className="text-muted-foreground">Months at $0</dt>
              <dd className="font-medium">{result.zeroPayMonths ?? "Not enough info"}</dd>
            </div>
            <div className="flex flex-col">
              <dt className="text-muted-foreground">First paid month</dt>
              <dd className="font-medium">{firstPaidLabel(result.firstPaidMonth)}</dd>
            </div>
          </dl>

          <ul className="flex flex-col gap-1 text-sm">
            <li>
              Effort, {nameOf(a)}: {a.effort}
            </li>
            <li>
              Effort, {nameOf(b)}: {b.effort}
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

          <p className="text-xs text-muted-foreground">{result.label}</p>
        </article>
      )}
    </section>
  );
}
