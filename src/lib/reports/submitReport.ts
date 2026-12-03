import {
  validateReportInput,
  type RawReportInput,
  type ReportData,
  type ReportErrors,
} from "@/lib/reports/validateReportInput";

const DUPLICATE_WINDOW_MS = 24 * 60 * 60 * 1000;
const HASH = /^[0-9a-f]{64}$/;

export type NewReport = ReportData & {
  submitterHash: string;
  status: "pending";
  verification: "self_reported";
  reporterId: null;
  isSample: false;
};

export type SubmitDeps = {
  db: {
    programIsActive: (programId: string) => Promise<boolean>;
    lastSubmittedAt: (programId: string, submitterHash: string) => Promise<Date | null>;
    create: (data: NewReport) => Promise<{ id: string }>;
  };
};

export type SubmitResult =
  | { ok: true; id: string; data: ReportData }
  | { ok: false; refused: true }
  | { ok: false; errors: ReportErrors }
  | { ok: false; notFound: true }
  | { ok: false; duplicate: true };

export async function submitReport(
  deps: SubmitDeps,
  raw: RawReportInput,
  submitterHash: string,
  now: Date,
): Promise<SubmitResult> {
  // No valid fingerprint means no duplicate check is possible, so refuse (fail closed).
  if (typeof submitterHash !== "string" || !HASH.test(submitterHash)) return { ok: false, refused: true };

  const v = validateReportInput(raw, now);
  if (!v.ok) return { ok: false, errors: v.errors };
  const { data } = v;

  if (!(await deps.db.programIsActive(data.programId))) return { ok: false, notFound: true };

  // Same program + same submitter within 24h is a duplicate; a future timestamp also blocks.
  const last = await deps.db.lastSubmittedAt(data.programId, submitterHash);
  if (last && now.getTime() - last.getTime() < DUPLICATE_WINDOW_MS) return { ok: false, duplicate: true };

  // Status and verification are fixed here, never taken from the form: pending never counts.
  const { id } = await deps.db.create({
    ...data,
    submitterHash,
    status: "pending",
    verification: "self_reported",
    reporterId: null,
    isSample: false,
  });
  return { ok: true, id, data };
}
