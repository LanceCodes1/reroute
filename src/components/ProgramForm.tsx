"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ProgramFormState } from "@/app/navigator/actions";
import type { ProgramErrors, RawProgramInput } from "@/lib/validateProgramInput";
import { formDataToRaw } from "@/lib/programFormValues";
import { keepOnFailure, offlineMessage } from "@/lib/keepOnFailure";
import { FILLED_FIELD, isFilledField } from "@/lib/flyer/fillCue";

type Props = {
  action: (prev: ProgramFormState, formData: FormData) => Promise<ProgramFormState>;
  initialValues?: RawProgramInput;
  submitLabel: string;
  // Flyer Drop: a note above the fields ("AI draft from a flyer: check every field.") and the draft's own messages.
  notice?: string;
  initialErrors?: ProgramErrors;
  // Flyer Drop v2 (participants): the server always saves conditions as Unknown, so their form leaves the picker out.
  hideConditions?: boolean;
  // Send a flyer (Dec 15): fields Ari filled stand out (data-ari-filled + FILLED_FIELD; Base UI sets its own data-filled), and the mark follows edits.
  markFilled?: boolean;
};

const selectClass =
  "h-11 w-full rounded-lg border border-input bg-background px-2.5 text-base text-foreground aria-invalid:border-destructive";
const textareaClass = "min-h-24 text-base";
const inputClass = "h-11";

const CASH = ["hourly", "per_period", "total", "milestone"];

export function ProgramForm({ action, initialValues = {}, submitLabel, notice, initialErrors, hideConditions = false, markFilled = false }: Props) {
  // React 19 resets the DOM after an action; remounting the form after each result makes every
  // field re-render from the submitted values instead of falling back to the first option.
  const [attempt, setAttempt] = useState(0);
  const [state, formAction, pending] = useActionState<ProgramFormState, FormData>(
    async (prev, formData) => {
      // U42: a request that never arrives keeps the form and everything typed, with a message.
      const next = await keepOnFailure(
        () => action(prev, formData),
        () => ({ errors: {}, values: formDataToRaw(formData), message: offlineMessage(submitLabel, "the program list") }),
      );
      setAttempt((n) => n + 1);
      return next;
    },
    null,
  );
  const values = state?.values ?? initialValues;
  const errors = state?.errors ?? initialErrors ?? {};
  const [payType, setPayType] = useState(values.payType || "not_specified");
  // Controlled so a failed save never resets what the navigator picked.
  const [payPeriod, setPayPeriod] = useState(values.payPeriod ?? "");
  const [conditions, setConditions] = useState(values.conditionsStatus || "unknown");

  // One labeled field with its error and hint right beside it.
  const field = (key: string, label: string, control: (p: object) => React.ReactNode, hint?: string) => {
    const err = errors[key];
    const props = {
      id: key,
      ...(markFilled && { "data-fillable": "", "data-ari-filled": isFilledField(key, values[key]) ? "" : undefined }),
      name: key,
      "aria-invalid": err ? true : undefined,
      "aria-describedby": err ? `${key}-error` : hint ? `${key}-hint` : undefined,
    };
    return (
      <div data-field={key} className="flex scroll-mt-4 flex-col gap-1.5">
        <Label htmlFor={key}>{label}</Label>
        {control(props)}
        {hint && !err && (
          <p id={`${key}-hint`} className="text-sm text-muted-foreground">{hint}</p>
        )}
        {err && (
          <p id={`${key}-error`} role="alert" className="text-sm text-destructive">{err}</p>
        )}
      </div>
    );
  };

  const fill = markFilled ? ` ${FILLED_FIELD}` : "";
  // Menus are controlled, so their mark comes from state; text fields are marked on input (below).
  const menuFill = (key: string, value: string) => (markFilled ? { "data-ari-filled": isFilledField(key, value) ? "" : undefined } : {});
  const text = (key: string, label: string, hint?: string, extra: object = {}) =>
    field(key, label, (p) => <Input {...p} {...extra} className={`${inputClass}${fill}`} defaultValue={values[key] ?? ""} />, hint);
  const area = (key: string, label: string, hint?: string) =>
    field(key, label, (p) => <Textarea {...p} className={`${textareaClass}${fill}`} defaultValue={values[key] ?? ""} />, hint);
  // Typing in or clearing a text field updates its filled mark.
  const onInput = (e: React.FormEvent<HTMLFormElement>) => {
    const el = e.target as HTMLInputElement | HTMLTextAreaElement;
    if (el.hasAttribute?.("data-fillable")) el.toggleAttribute("data-ari-filled", isFilledField(el.name, el.value));
  };

  return (
    <form key={attempt} action={formAction} onInput={markFilled ? onInput : undefined} className="flex flex-col gap-5" noValidate>
      {notice && <FormNotice>{notice}</FormNotice>}
      {state?.message && (
        <p role="alert" className="rounded-lg border border-destructive bg-card px-4 py-2 text-sm text-destructive">
          {state.message}
        </p>
      )}
      {Object.keys(errors).length > 0 && (
        <p role="alert" className="rounded-lg border border-destructive bg-card px-4 py-2 text-sm text-destructive">
          Please fix the highlighted fields below.
        </p>
      )}

      {text("name", "Program name")}
      {text("orgName", "Organization running it")}
      {text("area", "Area", "City or neighborhood. Optional.")}
      {area("shortDescription", "Short description", "One or two sentences. Optional.")}
      {text("infoUrl", "Info link", "Full web address, like https://example.org/apply. Optional.", { inputMode: "url" })}
      {text("duration", "How long it lasts", "For example, 12 weeks. Optional.")}
      {/* Dec 9 (Lance): three optional fields, saved to existing columns. */}
      {text("hoursPerWeek", "Hours per week", "Whole number, 1 to 80. Optional.", { inputMode: "numeric" })}
      {text("credentialEarned", "Credential earned", "For example, Class A CDL. Optional.")}
      {area("whatYouDo", "What you do", "Up to 5 short lines, one per line. Optional.")}

      <fieldset className="flex flex-col gap-5 rounded-xl border bg-card p-4">
        <legend className="px-1 font-heading text-lg font-semibold">Pay</legend>
        {field("payType", "How does it pay?", (p) => (
          <select
            {...p}
            {...menuFill("payType", payType)}
            className={`${selectClass}${fill}`}
            value={payType}
            onChange={(e) => setPayType(e.target.value)}
          >
            <option value="not_specified">Not specified</option>
            <option value="hourly">Hourly</option>
            <option value="per_period">Per week, two weeks, or month</option>
            <option value="total">One total amount</option>
            <option value="milestone">Paid in milestones</option>
            <option value="non_cash">No cash (items or services)</option>
          </select>
        ))}

        {CASH.includes(payType) && (
          <>
            {text("payAmount", payType === "milestone" ? "Total pay (dollars)" : "Pay amount (dollars)", "Numbers only, like 18.50.", { inputMode: "decimal" })}
            {payType !== "milestone" &&
              text("payMaxAmount", "Top of range (dollars)", "Only if the pay is a range. Optional.", { inputMode: "decimal" })}
            {payType === "per_period" &&
              field("payPeriod", "How often?", (p) => (
                <select {...p} {...menuFill("payPeriod", payPeriod)} className={`${selectClass}${fill}`} value={payPeriod} onChange={(e) => setPayPeriod(e.target.value)}>
                  <option value="">Choose one</option>
                  <option value="week">Every week</option>
                  <option value="two_weeks">Every two weeks</option>
                  <option value="month">Every month</option>
                </select>
              ))}
            {payType === "milestone" &&
              text("payMilestones", "Number of milestones", "A whole number, like 3.", { inputMode: "numeric" })}
            {area("payExtras", "Extras on top of pay", "One per line, like “Bus pass”. Optional.")}
          </>
        )}
        {payType === "non_cash" && area("payItems", "What do people get?", "One item per line, like “Work boots”.")}
      </fieldset>

      <fieldset className="flex flex-col gap-5 rounded-xl border bg-card p-4">
        <legend className="px-1 font-heading text-lg font-semibold">Requirements</legend>
        {!hideConditions &&
          field("conditionsStatus", "Are there conditions to get paid?", (p) => (
            <select {...p} {...menuFill("conditionsStatus", conditions)} className={`${selectClass}${fill}`} value={conditions} onChange={(e) => setConditions(e.target.value)}>
              <option value="unknown">Unknown</option>
              <option value="reported">Reported by someone, not checked</option>
              <option value="confirmed">Confirmed by the program</option>
            </select>
          ))}
        {text("conditionsNote", "Conditions note", "What the conditions are. Optional.")}
        {text("conditionsSource", "Where you learned this", "Optional.")}
      </fieldset>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
        <Link href="/navigator" className="inline-flex h-11 items-center justify-center rounded-lg border px-4 text-sm font-medium hover:bg-muted">
          Cancel
        </Link>
        <Button type="submit" size="lg" disabled={pending} className="h-11">
          {pending ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

// The AI-draft banner. Send a flyer renders it above the form itself, so the "Ari filled these" line can sit under it.
export function FormNotice({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <p data-form-notice className={`flex items-start gap-2 rounded-lg border-2 border-edge bg-muted px-4 py-3 font-semibold text-foreground ${className}`}>
      <Sparkles aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      {children}
    </p>
  );
}
