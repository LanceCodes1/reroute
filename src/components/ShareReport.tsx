"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { shareReportAction, type ShareReportState } from "@/app/programs/[id]/actions";
import { JOB_ANSWER_LABEL } from "@/lib/reports/reportLabels";
import { keepOnFailure, offlineMessage } from "@/lib/keepOnFailure";

const text = (formData: FormData, key: string) => {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const FIRST_YEAR = 2000;
const ANSWERS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "unknown", label: "Not sure" },
] as const;

const selectClass =
  "h-11 rounded-lg border border-input bg-background px-2.5 text-base text-foreground aria-invalid:border-destructive";

// currentYear comes from the server (Pacific) so the year list matches on server and client.
export function ShareReport({ programId, currentYear }: { programId: string; currentYear: number }) {
  const [open, setOpen] = useState(false);
  // Remount after each result so the selects re-render from the submitted values (React 19 form reset).
  const [attempt, setAttempt] = useState(0);
  // Controlled answers: React 19's form reset can't clear them, so an error never loses what was picked.
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [job, setJob] = useState("");
  const [state, formAction, pending] = useActionState<ShareReportState, FormData>(async (prev, formData) => {
    // U42: a request that never arrives keeps the answers, with a message.
    const next = await keepOnFailure<ShareReportState>(
      () => shareReportAction(prev, formData),
      () => ({
        kind: "message",
        message: offlineMessage("Send report"),
        values: { month: text(formData, "month"), year: text(formData, "year"), job: text(formData, "jobWithin90Days") },
      }),
    );
    if (next && next.kind !== "saved") {
      setMonth(next.values.month);
      setYear(next.values.year);
      setJob(next.values.job);
    }
    setAttempt((n) => n + 1);
    return next;
  }, null);

  const years = Array.from({ length: currentYear - FIRST_YEAR + 1 }, (_, i) => String(currentYear - i));
  const errors = state?.kind === "errors" ? state.errors : {};
  const exitError = errors.exitMonth;

  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-card p-5 text-card-foreground">
      <h2 className="font-heading text-sm font-semibold text-muted-foreground">
        Went through this program?
      </h2>

      {state?.kind === "saved" ? (
        <div role="status" className="flex flex-col gap-2 text-sm">
          <p className="text-base font-medium text-foreground">Thanks. Your report is waiting for review.</p>
          <p>
            We saved: this program, the month you left ({state.month}), your answer (
            {JOB_ANSWER_LABEL[state.answer]}), and when you sent it.
          </p>
          <p>
            We also keep a scrambled code from this browser so it can&apos;t send twice in 24 hours. We
            don&apos;t store your name, contact info, or IP address.
          </p>
          <p>A navigator reviews every report first. Until then it doesn&apos;t change any numbers.</p>
        </div>
      ) : !open ? (
        <div>
          <Button type="button" variant="outline" size="action" onClick={() => setOpen(true)} aria-expanded={false}>
            Share what happened
          </Button>
        </div>
      ) : (
        <form key={attempt} action={formAction} className="flex flex-col gap-4" noValidate>
          <input type="hidden" name="programId" value={programId} />
          <p className="text-sm text-muted-foreground">
            Sample data site. Please don&apos;t include real personal details. A navigator reviews every
            report before it counts.
          </p>

          {state?.kind === "duplicate" && (
            <p role="alert" className="rounded-lg border border-destructive bg-card px-4 py-2 text-sm text-destructive">
              You already shared a report for this program in the last 24 hours.
            </p>
          )}
          {state?.kind === "message" && (
            <p role="alert" className="rounded-lg border border-destructive bg-card px-4 py-2 text-sm text-destructive">
              {state.message}
            </p>
          )}

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">When did you leave the program?</legend>
            <div className="flex flex-wrap gap-3">
              <div className="flex flex-col gap-1">
                <Label htmlFor="report-month">Month</Label>
                <select
                  id="report-month"
                  name="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className={selectClass}
                  aria-invalid={exitError ? true : undefined}
                  aria-describedby={exitError ? "report-exit-error" : undefined}
                >
                  <option value="">Choose…</option>
                  {MONTHS.map((m, i) => (
                    <option key={m} value={String(i + 1).padStart(2, "0")}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="report-year">Year</Label>
                <select
                  id="report-year"
                  name="year"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className={selectClass}
                  aria-invalid={exitError ? true : undefined}
                  aria-describedby={exitError ? "report-exit-error" : undefined}
                >
                  <option value="">Choose…</option>
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {exitError && (
              <p id="report-exit-error" role="alert" className="text-sm text-destructive">
                {exitError}
              </p>
            )}
          </fieldset>

          <fieldset
            className="flex flex-col gap-2"
            aria-invalid={errors.jobWithin90Days ? true : undefined}
            aria-describedby={errors.jobWithin90Days ? "report-job-error" : undefined}
          >
            <legend className="mb-2 text-sm font-medium">Did you get a job within 90 days of leaving?</legend>
            <div className="flex flex-wrap gap-4">
              {ANSWERS.map((a) => (
                <label key={a.value} className="flex min-h-11 items-center gap-2 text-base">
                  <input
                    type="radio"
                    name="jobWithin90Days"
                    value={a.value}
                    checked={job === a.value}
                    onChange={() => setJob(a.value)}
                    className="size-5 accent-primary"
                  />
                  {a.label}
                </label>
              ))}
            </div>
            {errors.jobWithin90Days && (
              <p id="report-job-error" role="alert" className="text-sm text-destructive">
                {errors.jobWithin90Days}
              </p>
            )}
          </fieldset>

          {errors.programId && (
            <p role="alert" className="text-sm text-destructive">
              {errors.programId}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="outline" size="action" disabled={pending}>
              {pending ? "Sending…" : "Send report"}
            </Button>
            <Button type="button" variant="ghost" size="action" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
